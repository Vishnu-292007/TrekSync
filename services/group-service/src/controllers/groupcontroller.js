import {createGroup } from "../services/groupservice.js";

const createGroupController = async(req,res,next)=>
{
    try
    {
        const groupData=req.body;
        const userId=req.userId;
        const group= await createGroup(groupData,userId);
        return res.status(201).json({message:"Group created successfully",data:group});
    }
    catch(error) 
    {
        next(error);
    }
}

export {createGroupController};