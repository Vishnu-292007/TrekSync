import dotenv from 'dotenv';
import app from "./app.js";
import connectDB from "./config/db.js";

dotenv.config();

const PORT =process.env.PORT || 3002;

const startServer = async() => {
    try{
        // await connectDB();
        app.listen(PORT,()=>{
            console.log("Group Service is Running on PORT",PORT);
        })
    }catch(error)
    {
        console.log("Error in Starting Server",error.message);
    }
}

startServer();
