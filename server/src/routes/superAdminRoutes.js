import { Router } from 'express'
import { body, param } from 'express-validator'
import { createSuperAdminController } from '../controllers/superAdminController.js'
import { createSuperAdminAuthenticate } from '../middleware/superAdminAuth.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { createAuthRateLimiter } from '../middleware/rateLimiter.js'
import { createSuperAdminService } from '../services/superAdminService.js'

export function createSuperAdminRouter(dependencies = {}) {
  const router = Router()
  const service = dependencies.service || createSuperAdminService(dependencies)
  const controller =
    dependencies.controller || createSuperAdminController({ service })
  const authenticate =
    dependencies.authenticate || createSuperAdminAuthenticate(dependencies)

  router.post(
    '/auth/login',
    createAuthRateLimiter({ limit: 10 }),
    [
      body('loginCode').isString().trim().notEmpty(),
      body('password').isString().notEmpty(),
    ],
    validateRequest,
    controller.login,
  )
  router.get('/auth/me', authenticate, controller.me)

  router.use('/admins', authenticate)
  router.get('/admins', controller.list)
  router.post(
    '/admins',
    [
      body('name').isString().trim().isLength({ min: 2, max: 120 }),
      body('email').isEmail().normalizeEmail(),
      body('phone').isString().trim().matches(/^(?:\+?8801[3-9]\d{8}|01[3-9]\d{8})$/),
      body('password')
        .isString()
        .isStrongPassword({
          minLength: 8,
          minLowercase: 1,
          minUppercase: 1,
          minNumbers: 1,
          minSymbols: 0,
        }),
    ],
    validateRequest,
    controller.create,
  )
  router.patch(
    '/admins/:id',
    [
      param('id').isMongoId(),
      body('name').optional().isString().trim().isLength({ min: 2, max: 120 }),
      body('email').optional().isEmail().normalizeEmail(),
      body('phone')
        .optional()
        .isString()
        .trim()
        .matches(/^(?:\+?8801[3-9]\d{8}|01[3-9]\d{8})$/),
      body('password')
        .optional({ checkFalsy: true })
        .isString()
        .isStrongPassword({
          minLength: 8,
          minLowercase: 1,
          minUppercase: 1,
          minNumbers: 1,
          minSymbols: 0,
        }),
    ],
    validateRequest,
    controller.update,
  )
  router.patch(
    '/admins/:id/status',
    [
      param('id').isMongoId(),
      body('status').isIn(['active', 'blocked']),
    ],
    validateRequest,
    controller.status,
  )
  router.delete(
    '/admins/:id',
    [param('id').isMongoId()],
    validateRequest,
    controller.delete,
  )

  return router
}

export default createSuperAdminRouter()
