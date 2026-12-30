import {createGroup,getMyGroups,discoverPublicGroups,updateGroup,deleteGroup,leaveGroup,removeMember,updateMemberRole,transferOwnership} from "../services/groupservice.js";

import { getSafeUserIdentities } from "../services/userverificationservice.js";

const createGroupController = async(req,res,next)=>
{
    try
    {
        const groupData=req.body;
        const userId=req.userId;
        const group= await createGroup(groupData,userId);
        return res.status(201).json({
            success: true,
            message: "Group created successfully",
            data: group
        });
    }
    catch(error) 
    {
        next(error);
    }
}

const getGroupDetailsController = async (req, res) => {
    // requireGroupMember has already checked this group. Never let the caller
    // supply arbitrary user IDs or expose the underlying User records.
    const group = req.group.toObject();
    const identities = await getSafeUserIdentities(group.members.map(m => String(m.userId)))
        .catch(() => []); // The group remains usable during a profile service outage.
    const people = new Map(identities.map(person => [person.user_id, person]));
    for (const member of group.members) {
        const person = people.get(String(member.userId));
        if (person) {
            member.name = person.display_name;
            member.profileImage = person.profile_image || null;
        }
    }

    return res.status(200).json({
        success: true,
        message: "Group details retrieved successfully",
        data: group
    });
};

const getMyGroupsController = async (req, res, next) => {
    try {
        const userId = req.userId;
        const groups = await getMyGroups(userId);

        return res.status(200).json({
            success: true,
            message: "Groups retrieved successfully",
            data: groups
        });
    }
    catch (error) {
        next(error);
    }
};

const discoverPublicGroupsController = async (req, res, next) => {
    try {
        const groups = await discoverPublicGroups(req.userId);

        return res.status(200).json({
            success: true,
            message: "Public groups retrieved successfully",
            data: groups
        });
    }
    catch (error) {
        next(error);
    }
};

const updateGroupController = async (req, res, next) => {
    try {
        const group = req.group;
        const updateData = req.body;
        const userId = req.userId;

        const updatedGroup = await updateGroup(
            group,
            updateData,
            userId
        );

        return res.status(200).json({
            success: true,
            message: "Group updated successfully",
            data: updatedGroup
        });
    }
    catch (error) {
        next(error);
    }
};

const deleteGroupController = async (req, res, next) => {

    try {
        const group = req.group;
        const userId = req.userId;

        await deleteGroup(group, userId);

        return res.status(200).json({
            success: true,
            message: "Group deleted successfully"
        });
    }
    catch (error) {
        next(error);
    }
};

const leaveGroupController = async (req, res, next) => {
    try {
        const group = req.group;
        const userId = req.userId;

        await leaveGroup(group, userId);

        return res.status(200).json({
            success: true,
            message: "Group left successfully"
        });
    }
    catch (error) {
        next(error);
    }
};

const removeMemberController = async (req, res, next) => {
    try {
        const group = req.group;
        const userId = req.userId;
        const memberId = req.params.memberId;

        await removeMember(group, userId, memberId);

        return res.status(200).json({
            success: true,
            message: "Member removed successfully"
        });
    }
    catch (error) {
        next(error);
    }
};

const updateMemberRoleController = async (req, res, next) => {
    try {
        const group = req.group;
        const userId = req.userId;
        const memberId = req.params.memberId;
        const { role } = req.body;

        const updatedMember = await updateMemberRole(
            group,
            userId,
            memberId,
            role
        );

        return res.status(200).json({
            success: true,
            message: "Member role updated successfully",
            data: updatedMember
        });
    }
    catch (error) {
        next(error);
    }
};

const transferOwnershipController = async (req, res, next) => {
    try {
        const group = req.group;
        const userId = req.userId;
        const { newOwnerId } = req.body;

        const updatedGroup = await transferOwnership(
            group,
            userId,
            newOwnerId
        );

        return res.status(200).json({
            success: true,
            message: "Ownership transferred successfully",
            data: updatedGroup
        });
    }
    catch (error) {
        next(error);
    }
};

export {createGroupController, getGroupDetailsController, getMyGroupsController, discoverPublicGroupsController, updateGroupController, deleteGroupController, leaveGroupController, removeMemberController, updateMemberRoleController, transferOwnershipController};
