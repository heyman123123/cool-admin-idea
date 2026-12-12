declare namespace Eps {
	interface AiApiKeyEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiChannelEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiUsageLogEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiMemberEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiModelEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiProviderEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiRouteEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiTeamEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysDepartmentEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysLogEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysMenuEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysParamEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysRoleEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysUserEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsArticleEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsChannelEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsModelEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsSiteEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface DictInfoEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface DictTypeEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayAccountEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayApiKeyEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayAuditEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayBlacklistEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayChannelEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayCurrencyEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayOrderEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayReconBatchEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayRiskRuleEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PaySettlementEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PaySplitRuleEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayWithdrawEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PluginInfoEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface RecycleDataEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SaasMemberEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SpaceInfoEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SpaceTypeEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface TaskInfoEntity {
		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	type json = any;

	interface PagePagination {
		size: number;
		page: number;
		total: number;
		[key: string]: any;
	}

	interface PageResponse<T> {
		pagination: PagePagination;
		list: T[];
		[key: string]: any;
	}

	interface AiApikeyPageResponse {
		pagination: PagePagination;
		list: AiApiKeyEntity[];
	}

	interface AiChannelPageResponse {
		pagination: PagePagination;
		list: AiChannelEntity[];
	}

	interface AiLogPageResponse {
		pagination: PagePagination;
		list: AiUsageLogEntity[];
	}

	interface AiMemberPageResponse {
		pagination: PagePagination;
		list: AiMemberEntity[];
	}

	interface AiModelPageResponse {
		pagination: PagePagination;
		list: AiModelEntity[];
	}

	interface AiProviderPageResponse {
		pagination: PagePagination;
		list: AiProviderEntity[];
	}

	interface AiRoutePageResponse {
		pagination: PagePagination;
		list: AiRouteEntity[];
	}

	interface AiTeamPageResponse {
		pagination: PagePagination;
		list: AiTeamEntity[];
	}

	interface BaseSysLogPageResponse {
		pagination: PagePagination;
		list: BaseSysLogEntity[];
	}

	interface BaseSysMenuPageResponse {
		pagination: PagePagination;
		list: BaseSysMenuEntity[];
	}

	interface BaseSysParamPageResponse {
		pagination: PagePagination;
		list: BaseSysParamEntity[];
	}

	interface BaseSysRolePageResponse {
		pagination: PagePagination;
		list: BaseSysRoleEntity[];
	}

	interface BaseSysUserPageResponse {
		pagination: PagePagination;
		list: BaseSysUserEntity[];
	}

	interface CmsArticlePageResponse {
		pagination: PagePagination;
		list: CmsArticleEntity[];
	}

	interface CmsChannelPageResponse {
		pagination: PagePagination;
		list: CmsChannelEntity[];
	}

	interface CmsModelPageResponse {
		pagination: PagePagination;
		list: CmsModelEntity[];
	}

	interface CmsSitePageResponse {
		pagination: PagePagination;
		list: CmsSiteEntity[];
	}

	interface DictInfoPageResponse {
		pagination: PagePagination;
		list: DictInfoEntity[];
	}

	interface DictTypePageResponse {
		pagination: PagePagination;
		list: DictTypeEntity[];
	}

	interface PayAccountPageResponse {
		pagination: PagePagination;
		list: PayAccountEntity[];
	}

	interface PayApiKeyPageResponse {
		pagination: PagePagination;
		list: PayApiKeyEntity[];
	}

	interface PayAuditPageResponse {
		pagination: PagePagination;
		list: PayAuditEntity[];
	}

	interface PayBlacklistPageResponse {
		pagination: PagePagination;
		list: PayBlacklistEntity[];
	}

	interface PayChannelPageResponse {
		pagination: PagePagination;
		list: PayChannelEntity[];
	}

	interface PayCurrencyPageResponse {
		pagination: PagePagination;
		list: PayCurrencyEntity[];
	}

	interface PayOrderPageResponse {
		pagination: PagePagination;
		list: PayOrderEntity[];
	}

	interface PayReconPageResponse {
		pagination: PagePagination;
		list: PayReconBatchEntity[];
	}

	interface PayRiskPageResponse {
		pagination: PagePagination;
		list: PayRiskRuleEntity[];
	}

	interface PaySettlementPageResponse {
		pagination: PagePagination;
		list: PaySettlementEntity[];
	}

	interface PaySplitRulePageResponse {
		pagination: PagePagination;
		list: PaySplitRuleEntity[];
	}

	interface PayWithdrawPageResponse {
		pagination: PagePagination;
		list: PayWithdrawEntity[];
	}

	interface PluginInfoPageResponse {
		pagination: PagePagination;
		list: PluginInfoEntity[];
	}

	interface RecycleDataPageResponse {
		pagination: PagePagination;
		list: RecycleDataEntity[];
	}

	interface SpaceInfoPageResponse {
		pagination: PagePagination;
		list: SpaceInfoEntity[];
	}

	interface SpaceTypePageResponse {
		pagination: PagePagination;
		list: SpaceTypeEntity[];
	}

	interface TaskInfoPageResponse {
		pagination: PagePagination;
		list: TaskInfoEntity[];
	}

	interface SaasMemberPageResponse {
		pagination: PagePagination;
		list: SaasMemberEntity[];
	}

	interface AiApikey {
		/**
		 * regenerate
		 */
		regenerate(data?: any): Promise<any>;

		/**
		 * setStatus
		 */
		setStatus(data?: any): Promise<any>;

		/**
		 * create
		 */
		create(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiApiKeyEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiApiKeyEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiApikeyPageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			regenerate: string;
			setStatus: string;
			create: string;
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			regenerate: boolean;
			setStatus: boolean;
			create: boolean;
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface AiChannel {
		/**
		 * pullModels
		 */
		pullModels(data?: any): Promise<any>;

		/**
		 * syncQuota
		 */
		syncQuota(data?: any): Promise<any>;

		/**
		 * setStatus
		 */
		setStatus(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * test
		 */
		test(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiChannelEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiChannelEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiChannelPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			pullModels: string;
			syncQuota: string;
			setStatus: string;
			delete: string;
			update: string;
			test: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			pullModels: boolean;
			syncQuota: boolean;
			setStatus: boolean;
			delete: boolean;
			update: boolean;
			test: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface AiDashboard {
		/**
		 * overview
		 */
		overview(data?: any): Promise<any>;

		/**
		 * overview
		 */
		overview(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: { overview: string };

		/**
		 * 权限状态
		 */
		_permission: { overview: boolean };

		request: Request;
	}

	interface AiLog {
		/**
		 * page
		 */
		page(data?: any): Promise<AiLogPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { page: string };

		/**
		 * 权限状态
		 */
		_permission: { page: boolean };

		request: Request;
	}

	interface AiMember {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiMemberEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiMemberEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiMemberPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface AiModel {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiModelEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiModelEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiModelPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface AiProvider {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiProviderEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiProviderEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiProviderPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface AiReport {
		/**
		 * usage
		 */
		usage(data?: any): Promise<any>;

		/**
		 * usage
		 */
		usage(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: { usage: string };

		/**
		 * 权限状态
		 */
		_permission: { usage: boolean };

		request: Request;
	}

	interface AiRoute {
		/**
		 * preview
		 */
		preview(data?: any): Promise<any>;

		/**
		 * preview
		 */
		preview(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * sort
		 */
		sort(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiRouteEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiRouteEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiRoutePageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			preview: string;
			delete: string;
			update: string;
			sort: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			preview: boolean;
			delete: boolean;
			update: boolean;
			sort: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface AiTeam {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<AiTeamEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<AiTeamEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<AiTeamPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface BaseCoding {
		/**
		 * getModuleTree
		 */
		getModuleTree(data?: any): Promise<any>;

		/**
		 * createCode
		 */
		createCode(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: { getModuleTree: string; createCode: string };

		/**
		 * 权限状态
		 */
		_permission: { getModuleTree: boolean; createCode: boolean };

		request: Request;
	}

	interface BaseComm {
		/**
		 * personUpdate
		 */
		personUpdate(data?: any): Promise<any>;

		/**
		 * uploadMode
		 */
		uploadMode(data?: any): Promise<any>;

		/**
		 * permmenu
		 */
		permmenu(data?: any): Promise<any>;

		/**
		 * program
		 */
		program(data?: any): Promise<any>;

		/**
		 * person
		 */
		person(data?: any): Promise<any>;

		/**
		 * upload
		 */
		upload(data?: any): Promise<any>;

		/**
		 * logout
		 */
		logout(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			personUpdate: string;
			uploadMode: string;
			permmenu: string;
			program: string;
			person: string;
			upload: string;
			logout: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			personUpdate: boolean;
			uploadMode: boolean;
			permmenu: boolean;
			program: boolean;
			person: boolean;
			upload: boolean;
			logout: boolean;
		};

		request: Request;
	}

	interface BaseOpen {
		/**
		 * refreshToken
		 */
		refreshToken(data?: any): Promise<any>;

		/**
		 * captcha
		 */
		captcha(data?: any): Promise<any>;

		/**
		 * login
		 */
		login(data?: any): Promise<any>;

		/**
		 * html
		 */
		html(data?: any): Promise<any>;

		/**
		 * eps
		 */
		eps(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			refreshToken: string;
			captcha: string;
			login: string;
			html: string;
			eps: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			refreshToken: boolean;
			captcha: boolean;
			login: boolean;
			html: boolean;
			eps: boolean;
		};

		request: Request;
	}

	interface BaseSysDepartment {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * order
		 */
		order(data?: any): Promise<any>;

		/**
		 * list
		 */
		list(data?: any): Promise<BaseSysDepartmentEntity[]>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: { delete: string; update: string; order: string; list: string; add: string };

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			order: boolean;
			list: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface BaseSysLog {
		/**
		 * setKeep
		 */
		setKeep(data?: any): Promise<any>;

		/**
		 * getKeep
		 */
		getKeep(data?: any): Promise<any>;

		/**
		 * clear
		 */
		clear(data?: any): Promise<any>;

		/**
		 * page
		 */
		page(data?: any): Promise<BaseSysLogPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { setKeep: string; getKeep: string; clear: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: { setKeep: boolean; getKeep: boolean; clear: boolean; page: boolean };

		request: Request;
	}

	interface BaseSysMenu {
		/**
		 * create
		 */
		create(data?: any): Promise<any>;

		/**
		 * export
		 */
		export(data?: any): Promise<any>;

		/**
		 * import
		 */
		import(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * parse
		 */
		parse(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<BaseSysMenuEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<BaseSysMenuEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<BaseSysMenuPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			create: string;
			export: string;
			import: string;
			delete: string;
			update: string;
			parse: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			create: boolean;
			export: boolean;
			import: boolean;
			delete: boolean;
			update: boolean;
			parse: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface BaseSysParam {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * html
		 */
		html(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<BaseSysParamEntity>;

		/**
		 * page
		 */
		page(data?: any): Promise<BaseSysParamPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			html: string;
			info: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			html: boolean;
			info: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface BaseSysRole {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<BaseSysRoleEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<BaseSysRoleEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<BaseSysRolePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface BaseSysUser {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * move
		 */
		move(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<BaseSysUserEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<BaseSysUserEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<BaseSysUserPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			move: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			move: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface CmsArticle {
		/**
		 * transition
		 */
		transition(data?: any): Promise<any>;

		/**
		 * distribute
		 */
		distribute(data?: any): Promise<any>;

		/**
		 * versions
		 */
		versions(data?: any): Promise<any>;

		/**
		 * rollback
		 */
		rollback(data?: any): Promise<any>;

		/**
		 * detail
		 */
		detail(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * save
		 */
		save(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<CmsArticleEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<CmsArticleEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<CmsArticlePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			transition: string;
			distribute: string;
			versions: string;
			rollback: string;
			detail: string;
			delete: string;
			update: string;
			save: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			transition: boolean;
			distribute: boolean;
			versions: boolean;
			rollback: boolean;
			detail: boolean;
			delete: boolean;
			update: boolean;
			save: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface CmsChannel {
		/**
		 * detail
		 */
		detail(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * save
		 */
		save(data?: any): Promise<any>;

		/**
		 * tree
		 */
		tree(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<CmsChannelEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<CmsChannelEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<CmsChannelPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			detail: string;
			delete: string;
			update: string;
			save: string;
			tree: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			detail: boolean;
			delete: boolean;
			update: boolean;
			save: boolean;
			tree: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface CmsModel {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<CmsModelEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<CmsModelEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<CmsModelPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface CmsSite {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<CmsSiteEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<CmsSiteEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<CmsSitePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface DictInfo {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * types
		 */
		types(data?: any): Promise<any>;

		/**
		 * data
		 */
		data(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<DictInfoEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<DictInfoEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<DictInfoPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			types: string;
			data: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			types: boolean;
			data: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface DictType {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<DictTypeEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<DictTypeEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<DictTypePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PayAccount {
		/**
		 * balances
		 */
		balances(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayAccountEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayAccountEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayAccountPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { balances: string; info: string; list: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: { balances: boolean; info: boolean; list: boolean; page: boolean };

		request: Request;
	}

	interface PayApiKey {
		/**
		 * revoke
		 */
		revoke(data?: any): Promise<any>;

		/**
		 * issue
		 */
		issue(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayApiKeyEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayApiKeyEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayApiKeyPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { revoke: string; issue: string; info: string; list: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: {
			revoke: boolean;
			issue: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface PayAudit {
		/**
		 * info
		 */
		info(data?: any): Promise<PayAuditEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayAuditEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayAuditPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { info: string; list: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: { info: boolean; list: boolean; page: boolean };

		request: Request;
	}

	interface PayBlacklist {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayBlacklistEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayBlacklistEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayBlacklistPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PayChannel {
		/**
		 * setSecret
		 */
		setSecret(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * test
		 */
		test(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayChannelEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayChannelEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayChannelPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			setSecret: string;
			delete: string;
			update: string;
			test: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			setSecret: boolean;
			delete: boolean;
			update: boolean;
			test: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PayCurrency {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayCurrencyEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayCurrencyEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayCurrencyPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PayOrder {
		/**
		 * credentialChain
		 */
		credentialChain(data?: any): Promise<any>;

		/**
		 * sync
		 */
		sync(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayOrderEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayOrderEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayOrderPageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			credentialChain: string;
			sync: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			credentialChain: boolean;
			sync: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface PayRecon {
		/**
		 * trialBalance
		 */
		trialBalance(data?: any): Promise<any>;

		/**
		 * handleDiff
		 */
		handleDiff(data?: any): Promise<any>;

		/**
		 * import
		 */
		import(data?: any): Promise<any>;

		/**
		 * match
		 */
		match(data?: any): Promise<any>;

		/**
		 * diffs
		 */
		diffs(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayReconBatchEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayReconBatchEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayReconPageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			trialBalance: string;
			handleDiff: string;
			import: string;
			match: string;
			diffs: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			trialBalance: boolean;
			handleDiff: boolean;
			import: boolean;
			match: boolean;
			diffs: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface PayRisk {
		/**
		 * events
		 */
		events(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * check
		 */
		check(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayRiskRuleEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayRiskRuleEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayRiskPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			events: string;
			delete: string;
			update: string;
			check: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			events: boolean;
			delete: boolean;
			update: boolean;
			check: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PaySettlement {
		/**
		 * confirm
		 */
		confirm(data?: any): Promise<any>;

		/**
		 * create
		 */
		create(data?: any): Promise<any>;

		/**
		 * payout
		 */
		payout(data?: any): Promise<any>;

		/**
		 * export
		 */
		export(data?: any): Promise<any>;

		/**
		 * items
		 */
		items(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PaySettlementEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PaySettlementEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PaySettlementPageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			confirm: string;
			create: string;
			payout: string;
			export: string;
			items: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			confirm: boolean;
			create: boolean;
			payout: boolean;
			export: boolean;
			items: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface PaySplitRule {
		/**
		 * validate
		 */
		validate(data?: any): Promise<any>;

		/**
		 * execute
		 */
		execute(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * items
		 */
		items(data?: any): Promise<any>;

		/**
		 * save
		 */
		save(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PaySplitRuleEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PaySplitRuleEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PaySplitRulePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			validate: string;
			execute: string;
			delete: string;
			update: string;
			items: string;
			save: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			validate: boolean;
			execute: boolean;
			delete: boolean;
			update: boolean;
			items: boolean;
			save: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface PayWithdraw {
		/**
		 * approve
		 */
		approve(data?: any): Promise<any>;

		/**
		 * reject
		 */
		reject(data?: any): Promise<any>;

		/**
		 * payout
		 */
		payout(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PayWithdrawEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PayWithdrawEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PayWithdrawPageResponse>;

		/**
		 * 权限标识
		 */
		permission: {
			approve: string;
			reject: string;
			payout: string;
			info: string;
			list: string;
			page: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			approve: boolean;
			reject: boolean;
			payout: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
		};

		request: Request;
	}

	interface PayDashboard {
		/**
		 * overview
		 */
		overview(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: { overview: string };

		/**
		 * 权限状态
		 */
		_permission: { overview: boolean };

		request: Request;
	}

	interface PluginInfo {
		/**
		 * install
		 */
		install(data?: any): Promise<any>;

		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<PluginInfoEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<PluginInfoEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<PluginInfoPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			install: string;
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			install: boolean;
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface RecycleData {
		/**
		 * restore
		 */
		restore(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<RecycleDataEntity>;

		/**
		 * page
		 */
		page(data?: any): Promise<RecycleDataPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { restore: string; info: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: { restore: boolean; info: boolean; page: boolean };

		request: Request;
	}

	interface SpaceInfo {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<SpaceInfoEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<SpaceInfoEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<SpaceInfoPageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface SpaceType {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<SpaceTypeEntity>;

		/**
		 * list
		 */
		list(data?: any): Promise<SpaceTypeEntity[]>;

		/**
		 * page
		 */
		page(data?: any): Promise<SpaceTypePageResponse>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			info: string;
			list: string;
			page: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			info: boolean;
			list: boolean;
			page: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface TaskInfo {
		/**
		 * delete
		 */
		delete(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * start
		 */
		start(data?: any): Promise<any>;

		/**
		 * once
		 */
		once(data?: any): Promise<any>;

		/**
		 * stop
		 */
		stop(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<TaskInfoEntity>;

		/**
		 * page
		 */
		page(data?: any): Promise<TaskInfoPageResponse>;

		/**
		 * log
		 */
		log(data?: any): Promise<any>;

		/**
		 * add
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			delete: string;
			update: string;
			start: string;
			once: string;
			stop: string;
			info: string;
			page: string;
			log: string;
			add: string;
		};

		/**
		 * 权限状态
		 */
		_permission: {
			delete: boolean;
			update: boolean;
			start: boolean;
			once: boolean;
			stop: boolean;
			info: boolean;
			page: boolean;
			log: boolean;
			add: boolean;
		};

		request: Request;
	}

	interface SaasMember {
		/**
		 * resetPassword
		 */
		resetPassword(data?: any): Promise<any>;

		/**
		 * update
		 */
		update(data?: any): Promise<any>;

		/**
		 * info
		 */
		info(data?: any): Promise<SaasMemberEntity>;

		/**
		 * page
		 */
		page(data?: any): Promise<SaasMemberPageResponse>;

		/**
		 * 权限标识
		 */
		permission: { resetPassword: string; update: string; info: string; page: string };

		/**
		 * 权限状态
		 */
		_permission: { resetPassword: boolean; update: boolean; info: boolean; page: boolean };

		request: Request;
	}

	interface RequestOptions {
		url: string;
		method?: "OPTIONS" | "GET" | "HEAD" | "POST" | "PUT" | "DELETE" | "TRACE" | "CONNECT";
		data?: any;
		params?: any;
		headers?: any;
		timeout?: number;
		[key: string]: any;
	}

	type Request = (options: RequestOptions) => Promise<any>;

	type DictKey =
		| "customer_category"
		| "customer_level"
		| "unit"
		| "supplier_category"
		| "pay_method"
		| "is_consignment";

	type Service = {
		request: Request;

		ai: {
			apikey: AiApikey;
			channel: AiChannel;
			dashboard: AiDashboard;
			log: AiLog;
			member: AiMember;
			model: AiModel;
			provider: AiProvider;
			report: AiReport;
			route: AiRoute;
			team: AiTeam;
		};
		base: {
			coding: BaseCoding;
			comm: BaseComm;
			open: BaseOpen;
			sys: {
				department: BaseSysDepartment;
				log: BaseSysLog;
				menu: BaseSysMenu;
				param: BaseSysParam;
				role: BaseSysRole;
				user: BaseSysUser;
			};
		};
		cms: { article: CmsArticle; channel: CmsChannel; model: CmsModel; site: CmsSite };
		dict: { info: DictInfo; type: DictType };
		pay: {
			account: PayAccount;
			apiKey: PayApiKey;
			audit: PayAudit;
			blacklist: PayBlacklist;
			channel: PayChannel;
			currency: PayCurrency;
			order: PayOrder;
			recon: PayRecon;
			risk: PayRisk;
			settlement: PaySettlement;
			splitRule: PaySplitRule;
			withdraw: PayWithdraw;
			dashboard: PayDashboard;
		};
		plugin: { info: PluginInfo };
		recycle: { data: RecycleData };
		space: { info: SpaceInfo; type: SpaceType };
		task: { info: TaskInfo };
		saas: { member: SaasMember };
	};
}
