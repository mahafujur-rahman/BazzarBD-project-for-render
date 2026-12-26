import { Router } from 'express'
import { body, param } from 'express-validator'
import {
  addAddressController,
  deleteAddressController,
  listAddressesController,
  updateAddressController,
} from '../controllers/addressController.js'
import { authenticate, authorizeRoles } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validateRequest.js'

const router = Router()
const addressRules = [
  body('label').optional().isString(),
  body('recipientName').isString().notEmpty(),
  body('phone').isString().notEmpty(),
  body('division').isString().notEmpty(),
  body('district').isString().notEmpty(),
  body('upazila').isString().notEmpty(),
  body('area').isString().notEmpty(),
  body('postalCode').optional().isString(),
  body('fullAddress').isString().notEmpty(),
  body('deliveryInstructions').optional().isString(),
  body('isDefault').optional().isBoolean(),
]

router.use(authenticate, authorizeRoles('customer'))
router.get('/', listAddressesController)
router.post('/', addressRules, validateRequest, addAddressController)
router.patch(
  '/:id',
  [
    param('id').isMongoId(),
    body('label').optional().isString(),
    body('recipientName').optional().isString().notEmpty(),
    body('phone').optional().isString().notEmpty(),
    body('division').optional().isString().notEmpty(),
    body('district').optional().isString().notEmpty(),
    body('upazila').optional().isString().notEmpty(),
    body('area').optional().isString().notEmpty(),
    body('postalCode').optional().isString(),
    body('fullAddress').optional().isString().notEmpty(),
    body('deliveryInstructions').optional().isString(),
    body('isDefault').optional().isBoolean(),
  ],
  validateRequest,
  updateAddressController,
)
router.delete(
  '/:id',
  [param('id').isMongoId()],
  validateRequest,
  deleteAddressController,
)

export default router
