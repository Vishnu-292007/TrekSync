import { inviteUser,respondToInvitation,getPendingInvitations } from "../services/invitationservice.js";
import { resolveUserByEmail } from "../services/userverificationservice.js";

const inviteUserController = async (req, res, next) => {
    try {
        const group = req.group;
        const invitedBy = req.userId;
        const invitedUser = req.body.email
            ? await resolveUserByEmail(req.body.email)
            : req.body.invitedUser;

        const invitation = await inviteUser(
            group,
            invitedBy,
            invitedUser,
            Boolean(req.body.email)
        );

        return res.status(201).json({
            success: true,
            message: "Invitation created successfully",
            data: invitation
        });
    }
    catch (error) {
        next(error);
    }
};

const respondToInvitationController = async (req, res, next) => {
    try {
        const invitationId = req.params.invitationId;
        const userId = req.userId;
        const { status } = req.body;

        const invitation = await respondToInvitation(
            invitationId,
            userId,
            status
        );

        return res.status(200).json({
            success: true,
            message: `Invitation ${status} successfully`,
            data: invitation
        });
    }
    catch (error) {
        next(error);
    }
};

const getPendingInvitationsController = async (req, res, next) => {

    try {
        const userId = req.userId;

        const invitations = await getPendingInvitations(userId);

        return res.status(200).json({
            success: true,
            message: "Pending invitations retrieved successfully",
            data: invitations
        });
    }
    catch (error) {
        next(error);
    }
};

export { inviteUserController, respondToInvitationController, getPendingInvitationsController };
