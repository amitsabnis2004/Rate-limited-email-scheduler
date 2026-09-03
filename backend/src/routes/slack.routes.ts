import { Router } from 'express';
import {
  getSlackAuthUrl,
  handleSlackCallback,
  getSlackStatus,
  disconnectSlack,
  mockConnectSlack,
} from '../controllers/slack.controller';

const router = Router();

router.get('/auth', getSlackAuthUrl);
router.get('/callback', handleSlackCallback);
router.get('/status', getSlackStatus);
router.post('/disconnect', disconnectSlack);
router.get('/mock-connect', mockConnectSlack);

export default router;
