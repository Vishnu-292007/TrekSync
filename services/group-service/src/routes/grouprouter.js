import express from 'express';
import {createGroupController} from '../controllers/groupcontroller.js';

const router=express.Router();

router.post('/',createGroupController);

export default router;
