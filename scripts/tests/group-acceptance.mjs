import {preview} from 'vite';
import {randomUUID,randomInt} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

if(process.env.TREKSYNC_ISOLATED_QA !== 'true') throw Error('Requires isolated QA stack on port 19080');
mkdirSync('build/tsqa-evidence', { recursive: true });
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH);
const origin='http://127.0.0.1:15173',target='http://127.0.0.1:19080';
const server=await preview({root:'frontend',configFile:false,preview:{host:'127.0.0.1',port:15173,strictPort:true,proxy:{'/api':{target,changeOrigin:true},'/social/socket.io':{target,ws:true},'/location/socket.io':{target,ws:true}}}});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN});
const a=await browser.newPage({viewport:{width:1440,height:960}}),b=await browser.newPage({viewport:{width:390,height:860}});
const suffix=randomUUID().slice(0,8);
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const shot=async(p,name)=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'build/tsqa-evidence/'+name+'.png',fullPage:true})};
const go=(p,path)=>p.goto(origin+path);
const failed=[];
for(const p of [a,b]){
 p.setDefaultTimeout(11000);
 p.on('dialog',d=>d.accept());
 p.on('pageerror',e=>failed.push(e.name));
 p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(origin+'/api/'))console.log('HTTP',r.status(),new URL(r.url()).pathname.replace(/[0-9a-f]{24}/g,'id'))});
}
async function register(p,name){
 const email=name+suffix+'@qa.invalid',password=randomUUID();
 await go(p,'/register');
 for(const [k,v] of Object.entries({name,email,password,phone:'9'+randomInt(100000000,1000000000),confirmPassword:password}))await p.locator('[name="'+k+'"]').fill(v);
 await p.locator('button[type=submit]').click();await p.waitForURL('**/login');
 await p.locator('[name=email]').fill(email);await p.locator('[name=password]').fill(password);
 await p.locator('button[type=submit]').click();await p.waitForURL('**/dashboard');return email;
}
async function create(name,visibility){
 await go(a,'/groups/create');await a.locator('#group-name').fill(name);
 await a.selectOption('#visibility',visibility);
 if(visibility==='public')await a.selectOption('[name=joinPolicy]','direct');
 await btn(a,'Create group').click();await a.waitForURL(/groups\/[a-f0-9]{24}$/);await a.locator('.detail-hero').waitFor();
 return new URL(a.url()).pathname;
}
try{
 const [,email]=await Promise.all([register(a,'Maya'),register(b,'Ravi')]);console.log('PASS 2 signups and logins');
 const path=await create('Alpine weekend','private');
 await a.locator('#invited-user-email').fill(email);await btn(a,'Send Invitation').click();
 await a.getByText('Invitation created successfully').waitFor();await shot(a,'01-owner');
 for(let i=0;i<10;i++){await go(b,'/notifications');if(await b.locator('.notifications-page').getByText(/Alpine weekend/).waitFor({timeout:1800}).then(()=>true,()=>false))break}
 const note=b.locator('.notifications-page');
 await note.getByRole('button',{name:'Accept',exact:true}).waitFor();await shot(b,'02-invitation');
 await note.getByRole('button',{name:'Accept',exact:true}).click();
 await note.getByText(/Invitation accepted|no longer pending/).first().waitFor();
 await b.reload();await note.getByText(/no longer pending/).first().waitFor();
 assert.equal(await note.getByRole('button',{name:'Accept',exact:true}).count(),0);await shot(b,'03-reconciled');
 await go(b,path);await b.getByText('View Members').waitFor();assert.equal(await b.locator('#invited-user-email').count(),0);
 await a.reload();await a.locator('.member-list').getByText('Ravi',{exact:true}).waitFor();
 console.log('PASS private group, automatic RabbitMQ delivery, notification acceptance and persistence');
 await go(a,path+'/members');await btn(a,'Promote to Admin').click();await btn(a,'Demote to Member').waitFor();
 await go(b,path+'/members');await b.getByRole('heading',{name:'Manage Members'}).waitFor();assert.equal(await btn(b,'Remove Member').count(),0);
 await btn(a,'Demote to Member').click();await btn(a,'Promote to Admin').waitFor();
 const name='Trail walkers '+suffix;
 const pub=await create(name,'public');
 await b.setViewportSize({width:768,height:1024});await go(b,'/groups/discover');
 const card=b.locator('article').filter({hasText:name});await card.getByRole('button',{name:'Join group'}).click();
 await card.getByText('View group').waitFor();await shot(b,'04-discovery');
 console.log('PASS roles and direct joining');
 await go(a,path+'/trips/create');await a.fill('#title','Alpine trek');await a.fill('#destination','Ooty');await a.fill('#startDate','2030-05-01');await a.fill('#endDate','2030-05-03');
 const tripResult=a.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/trips'));
 await a.locator('.create-trip-submit').click();
 const trip=(await (await tripResult).json()).data;
 await go(b,path+'/trips');await b.getByText('Alpine trek').first().waitFor();
 const map='/trips/'+trip._id+'/map';await go(a,map);await a.getByText('Trip participants',{exact:true}).click();
 await btn(a,'Add to trip').click();await btn(a,'Remove').waitFor();
 await go(b,map);await b.getByText('Your location',{exact:true}).waitFor();console.log('PASS trip and location access');
 await Promise.all([go(a,path+'/chat'),go(b,path+'/chat')]);await b.getByLabel('Message',{exact:true}).fill('Ready for the trail');await btn(b,'Send message').click();
 await a.getByText('Ready for the trail').waitFor();await shot(b,'05-chat');
 await go(a,path+'/members');await btn(a,'Remove Member').click();await a.getByText('Member removed successfully').waitFor();
 await go(a,path+'/chat');await a.getByLabel('Message',{exact:true}).fill('After removal');await btn(a,'Send message').click();
 await b.getByText(/only available to current group members/).waitFor();
 assert.equal(await b.getByText('After removal').count(),0);await shot(b,'06-revoked');
 await go(b,map);await b.getByText(/Trip access could not be confirmed/).waitFor();
 const denied=b.waitForResponse(r=>r.url().endsWith('/api'+path)&&r.status()===403);
 await go(b,path);await denied;
 console.log('PASS chat, connected socket revocation, location and group access denial');
 await go(a,path);await btn(a,'Create invitation link').click();
 const link=await a.locator('input[readonly]').inputValue();
 await b.goto(link);await btn(b,'Join group').click();await b.waitForURL(origin+path);await b.getByText('View Members').waitFor();
 console.log('PASS single-use link redemption');assert.deepEqual(failed,[]);
}catch(e){console.log('FAIL',e.name,e.message.split('\n')[0].replace(/#[\w-]+/g,'#redacted'),e.stack?.split('\n').find(l=>l.includes('file:'))?.slice(-26));process.exitCode=1}
finally{await browser.close();await server.close()}
