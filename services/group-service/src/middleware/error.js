const errorHandler=(err,req,res,next)=>{
    const statusCode= Number.isInteger(err.statusCode) && 
    err.statusCode >=400 && err.statusCode <600 ? err.statusCode : 500;

    const message=statusCode>=500 ? "Internal Server Error":err.message;

    console.error("Error:",err);

    return res.status(statusCode).json({ 
        success: false,
        message: message });
}

export default errorHandler;