import { createLink, listLinks, revokeLink, redeemLink, joinDirect } from "../controllers/admission.js";
import express from "express";

import {
    createGroupController,
    getGroupDetailsController,
    getMyGroupsController,
    discoverPublicGroupsController,
    updateGroupController,
    deleteGroupController,
    leaveGroupController,
    removeMemberController,
    updateMemberRoleController,
    transferOwnershipController
} from "../controllers/groupcontroller.js";

import {
    inviteUserController,
    respondToInvitationController,
    getPendingInvitationsController
} from "../controllers/invitationcontroller.js";

import {
    sendJoinRequestController,
    respondToJoinRequestController,
    getPendingJoinRequestsController
} from "../controllers/joinrequestcontroller.js";

import authMiddleware from "../middleware/auth.js";

import {
    validateJoinRequest,
    validateCreateGroup,
    validateUpdateGroup,
    validateInviteUser,
    validateInvitationResponse,
    validateJoinRequestResponse,
    validateMemberRole,
    validateTransferOwnership
} from "../middleware/validation.js";

import {
    requireGroupMember,
    requireGroupAdmin,
    requireGroupOwner
} from "../middleware/permission.js";

const router = express.Router();

const managers = [authMiddleware, requireGroupMember, requireGroupAdmin];
router.post("/:groupId/invite-links", ...managers, validateJoinRequest, createLink);
router.get("/:groupId/invite-links", ...managers, listLinks);
router.delete("/:groupId/invite-links/:linkId", ...managers, revokeLink);
router.post("/invite-links/redeem", authMiddleware, redeemLink);
router.post("/:groupId/join", authMiddleware, validateJoinRequest, joinDirect);

// 1. Create Group
router.post(
    "/",
    authMiddleware,
    validateCreateGroup,
    createGroupController
);

// 2. Get My Groups
router.get(
    "/my-groups",
    authMiddleware,
    getMyGroupsController
);

// 3. Discover Public Groups
router.get(
    "/public",
    authMiddleware,
    discoverPublicGroupsController
);

// 4. Get Pending Invitations
router.get(
    "/invitations/pending",
    authMiddleware,
    getPendingInvitationsController
);

// 5. Get Group Details
router.get(
    "/:groupId",
    authMiddleware,
    requireGroupMember,
    getGroupDetailsController
);

// 6. Update Group
router.patch(
    "/:groupId",
    authMiddleware,
    requireGroupMember,
    requireGroupAdmin,
    validateUpdateGroup,
    updateGroupController
);

// 7. Delete Group
router.delete(
    "/:groupId",
    authMiddleware,
    requireGroupMember,
    requireGroupOwner,
    deleteGroupController
);


// ==================== INVITATION ROUTES ====================

// 8. Invite User
router.post(
    "/:groupId/invitations",
    authMiddleware,
    requireGroupMember,
    requireGroupAdmin,
    validateInviteUser,
    inviteUserController
);

// 9. Respond to Invitation
router.patch(
    "/invitations/:invitationId/respond",
    authMiddleware,
    validateInvitationResponse,
    respondToInvitationController
);


// ==================== JOIN REQUEST ROUTES ====================

// 10. Send Join Request
router.post(
    "/:groupId/join-requests",
    authMiddleware,
    validateJoinRequest,
    sendJoinRequestController
);

// 11. Respond to Join Request
router.patch(
    "/:groupId/join-requests/:requestId/respond",
    authMiddleware,
    requireGroupMember,
    requireGroupAdmin,
    validateJoinRequestResponse,
    respondToJoinRequestController
);

// 12. Get Pending Join Requests
router.get(
    "/:groupId/join-requests/pending",
    authMiddleware,
    requireGroupMember,
    requireGroupAdmin,
    getPendingJoinRequestsController
);


// ==================== MEMBER MANAGEMENT ROUTES ====================

// 13. Leave Group
router.delete(
    "/:groupId/leave",
    authMiddleware,
    requireGroupMember,
    leaveGroupController
);

// 14. Remove Member
router.delete(
    "/:groupId/members/:memberId",
    authMiddleware,
    requireGroupMember,
    requireGroupOwner,
    removeMemberController
);

// 15. Update Member Role
router.patch(
    "/:groupId/members/:memberId/role",
    authMiddleware,
    requireGroupMember,
    requireGroupOwner,
    validateMemberRole,
    updateMemberRoleController
);

// 16. Transfer Ownership
router.patch(
    "/:groupId/ownership",
    authMiddleware,
    requireGroupMember,
    requireGroupOwner,
    validateTransferOwnership,
    transferOwnershipController
);

export default router;
