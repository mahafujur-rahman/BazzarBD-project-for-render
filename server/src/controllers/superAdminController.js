import {
  createAdmin,
  deleteAdmin,
  listAdmins,
  loginSuperAdmin,
  updateAdmin,
  updateAdminStatus,
} from '../services/superAdminService.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { ApiResponse } from '../utils/ApiResponse.js'

export function createSuperAdminController(dependencies = {}) {
  const service = dependencies.service || {
    login: loginSuperAdmin,
    listAdmins,
    createAdmin,
    updateAdmin,
    deleteAdmin,
    updateAdminStatus,
  }

  return {
    login: asyncHandler(async (req, res) =>
      ApiResponse.send(res, await service.login(req.body), 'Super Admin login successful'),
    ),
    me: asyncHandler(async (_req, res) =>
      ApiResponse.send(res, { role: 'super-admin' }, 'Super Admin authenticated'),
    ),
    list: asyncHandler(async (_req, res) =>
      ApiResponse.send(res, await service.listAdmins(), 'Admins retrieved'),
    ),
    create: asyncHandler(async (req, res) =>
      ApiResponse.send(res, await service.createAdmin(req.body), 'Admin created', 201),
    ),
    update: asyncHandler(async (req, res) =>
      ApiResponse.send(res, await service.updateAdmin(req.params.id, req.body), 'Admin updated'),
    ),
    delete: asyncHandler(async (req, res) =>
      ApiResponse.send(res, await service.deleteAdmin(req.params.id), 'Admin deleted'),
    ),
    status: asyncHandler(async (req, res) =>
      ApiResponse.send(
        res,
        await service.updateAdminStatus(req.params.id, req.body.status),
        'Admin status updated',
      ),
    ),
  }
}

const superAdminController = createSuperAdminController()

export const superAdminLoginController = superAdminController.login
export const superAdminMeController = superAdminController.me
export const superAdminListController = superAdminController.list
export const superAdminCreateController = superAdminController.create
export const superAdminUpdateController = superAdminController.update
export const superAdminDeleteController = superAdminController.delete
export const superAdminStatusController = superAdminController.status
