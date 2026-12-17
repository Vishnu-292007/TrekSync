import express from 'express';
import errorhandler from './middleware/error.js';
import notFound from './middleware/notFound.js';
import groupRouter from './routes/grouprouter.js';

const app = express();

app.use(express.json());
app.use('/api/groups', groupRouter);

app.get('/api/health',(req,res)=>{
    res.status(200).json("OK");
})

app.use(notFound);
app.use(errorhandler);

export default app;