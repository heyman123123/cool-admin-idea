import { BaseService } from '/@/cool';

/** 站点会员后台接口；后端不提供新增和删除，页面只开放启停与重置密码。 */
export default class SaasMemberService extends BaseService {
	constructor() {
		super('/admin/saas/member');
	}
}
