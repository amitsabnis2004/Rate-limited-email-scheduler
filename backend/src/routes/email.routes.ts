import { Router } from 'express';
import {
  scheduleEmails,
  getScheduledEmails,
  getSentEmails,
  searchEmails,
  getEmailDetail,
  deleteEmail,
  clearScheduled,
} from '../controllers/email.controller';

const router = Router();

router.post('/schedule', scheduleEmails);
router.get('/scheduled', getScheduledEmails);
router.get('/sent', getSentEmails);
router.get('/search', searchEmails);
router.delete('/scheduled/clear', clearScheduled);
router.get('/:id', getEmailDetail);
router.delete('/:id', deleteEmail);

export default router;
