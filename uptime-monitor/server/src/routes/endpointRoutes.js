const router = require('express').Router();
const c = require('../controllers/endpointController');
const validateId = require('../middleware/validateId');

router.route('/').get(c.list).post(c.create);
router.route('/:id').all(validateId).get(c.getOne).put(c.update).delete(c.remove);
router.post('/:id/ping', validateId, c.pingNow);
router.get('/:id/pings', validateId, c.history);

module.exports = router;
