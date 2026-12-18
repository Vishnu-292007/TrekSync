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

const getGroupDetailsController = (req, res, next) => {
    const group = req.group;

    return res.status(200).json({
        success: true,
        message: "Group details retrieved successfully",
        data: group
    });
};

export {createGroupController, getGroupDetailsController};