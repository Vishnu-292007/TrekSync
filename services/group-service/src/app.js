import express from 'express';
import errorhandler from './middleware/error.js';
import notFound from './middleware/notFound.js';

const app = express();

app.use(express.json());

app.get('/api/health',(req,res)=>{
    res.status(200).json("OK");
})

app.get('/api/test-error',(req,res,next)=>
{
    const error=new Error("Testing error middleware");
    error.statusCode=400;
    next(error);
})

app.use(notFound);
app.use(errorhandler);

export default app;