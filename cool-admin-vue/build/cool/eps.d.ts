declare namespace Eps {
	interface AiApiKeyEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 归属团队
		 */
		teamId?: number;

		/**
		 * 归属成员（可空=团队级 Key）
		 */
		memberId?: number;

		/**
		 * Key 名称/用途
		 */
		name?: string;

		/**
		 * sha256 摘要（只存 hash）
		 */
		keyHash?: char;

		/**
		 * 明文前缀（展示用）
		 */
		keyPrefix?: string;

		/**
		 * 允许模型 JSON 数组（null=全部）
		 */
		allowedModels?: string;

		/**
		 * 每分钟请求上限
		 */
		rpm?: number;

		/**
		 * 每天请求上限（0=不限）
		 */
		rpd?: number;

		/**
		 * token 总配额（null=不限）
		 */
		tokenQuota?: BigInt;

		/**
		 * 已用 token（累加）
		 */
		usedTokens?: BigInt;

		/**
		 * IP 白名单逗号分隔（空=不限）
		 */
		ipWhitelist?: string;

		/**
		 * 到期时间
		 */
		expiresAt?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 最近使用时间
		 */
		lastUsedTime?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiChannelEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 所属厂商（已停用，保留兼容）
		 */
		providerId?: number;

		/**
		 * 渠道名
		 */
		name?: string;

		/**
		 * 上游 BaseURL
		 */
		baseUrl?: string;

		/**
		 * 加密后的厂商 Key（AES-256-GCM）
		 */
		apiKeyCipher?: string;

		/**
		 * Key 脱敏前缀
		 */
		apiKeyPrefix?: string;

		/**
		 * 上游真实模型名 JSON 数组
		 */
		models?: string;

		/**
		 * 权重
		 */
		weight?: number;

		/**
		 * 优先级（越大越先）
		 */
		priority?: number;

		/**
		 * 超时 ms
		 */
		timeout?: number;

		/**
		 * 每分钟 token 上限
		 */
		tpm?: number;

		/**
		 * 并发上限
		 */
		concurrency?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 连续失败次数
		 */
		failCount?: number;

		/**
		 * 最近检测时间
		 */
		lastCheckTime?: string;

		/**
		 * 最近检测结果
		 */
		lastCheckResult?: string;

		/**
		 * 上游剩余额度摘要（Magpie quotas 等）
		 */
		quotaSummary?: string;

		/**
		 * 上游额度快照 JSON（usage + quotas）
		 */
		quotaSnapshot?: string;

		/**
		 * 上游额度同步时间
		 */
		quotaSyncTime?: string;

		/**
		 * 额外配置 JSON
		 */
		extraConfig?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiUsageLogEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 贯穿全链路，幂等键
		 */
		requestId?: string;

		/**
		 * 团队
		 */
		teamId?: number;

		/**
		 * 成员
		 */
		memberId?: number;

		/**
		 * 平台 Key
		 */
		apiKeyId?: number;

		/**
		 * 渠道
		 */
		channelId?: number;

		/**
		 * 平台模型名
		 */
		modelName?: string;

		/**
		 * 输入 token
		 */
		promptTokens?: number;

		/**
		 * 输出 token
		 */
		completionTokens?: number;

		/**
		 * 合计 token
		 */
		totalTokens?: number;

		/**
		 * 本次成本（USD）
		 */
		cost?: number;

		/**
		 * 多模态口径 JSON
		 */
		extraUsage?: string;

		/**
		 * 总耗时 ms
		 */
		duration?: number;

		/**
		 * 首字节耗时 ms（流式）
		 */
		firstTokenMs?: number;

		/**
		 * 是否流式
		 */
		isStream?: number;

		/**
		 * 返回 HTTP 状态
		 */
		httpStatus?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 错误码
		 */
		errorCode?: string;

		/**
		 * 错误摘要（脱敏，不存原文）
		 */
		errorMsg?: string;

		/**
		 * 客户端 IP
		 */
		clientIp?: string;

		/**
		 * 是否测试调用（渠道探活 / 带 X-AI-Test 的网关请求）
		 */
		isTest?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiMemberEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 所属团队
		 */
		teamId?: number;

		/**
		 * 姓名
		 */
		name?: string;

		/**
		 * 可挂 base_sys_user.id
		 */
		userId?: number;

		/**
		 * 邮箱（列表脱敏）
		 */
		email?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiModelEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 对外模型名（契约）
		 */
		name?: string;

		/**
		 * 能力类型
		 */
		capability?: string;

		/**
		 * 是否对成员开放
		 */
		isPublic?: number;

		/**
		 * 输入单价（USD / 1K tokens）
		 */
		priceIn?: number;

		/**
		 * 输出单价（USD / 1K tokens）
		 */
		priceOut?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiProviderEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 厂商名称
		 */
		name?: string;

		/**
		 * 唯一标识
		 */
		code?: string;

		/**
		 * 协议
		 */
		protocol?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiRouteEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 关联 ai_model.name
		 */
		modelName?: string;

		/**
		 * 选路策略
		 */
		strategy?: string;

		/**
		 * 失败最多换渠道次数
		 */
		maxRetry?: number;

		/**
		 * 故障转移开关
		 */
		failover?: number;

		/**
		 * 总超时 ms
		 */
		timeout?: number;

		/**
		 * 渠道池 JSON
		 */
		channels?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 排序号（越小越靠前）
		 */
		orderNum?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface AiTeamEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 团队名
		 */
		name?: string;

		/**
		 * 负责人（base_sys_user.id）
		 */
		leaderUserId?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysDepartmentEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 部门名称
		 */
		name?: string;

		/**
		 * 创建者ID
		 */
		userId?: number;

		/**
		 * 上级部门ID
		 */
		parentId?: number;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysLogEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 用户ID
		 */
		userId?: number;

		/**
		 * 行为
		 */
		action?: string;

		/**
		 * ip
		 */
		ip?: string;

		/**
		 * 参数
		 */
		params?: any;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 姓名
		 */
		name?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysMenuEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 父菜单ID
		 */
		parentId?: number;

		/**
		 * 菜单名称
		 */
		name?: string;

		/**
		 * 菜单地址
		 */
		router?: string;

		/**
		 * 权限标识
		 */
		perms?: string;

		/**
		 * 类型 0-目录 1-菜单 2-按钮
		 */
		type?: number;

		/**
		 * 图标
		 */
		icon?: string;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 视图地址
		 */
		viewPath?: string;

		/**
		 * 路由缓存
		 */
		keepAlive?: boolean;

		/**
		 * 是否显示
		 */
		isShow?: boolean;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysParamEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 键
		 */
		keyName?: string;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * 数据
		 */
		data?: string;

		/**
		 * 数据类型 0-字符串 1-富文本 2-文件
		 */
		dataType?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysRoleEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 用户ID
		 */
		userId?: string;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * 角色标签
		 */
		label?: string;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 数据权限是否关联上下级
		 */
		relevance?: boolean;

		/**
		 * 菜单权限
		 */
		menuIdList?: any;

		/**
		 * 部门权限
		 */
		departmentIdList?: any;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface BaseSysUserEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 部门ID
		 */
		departmentId?: number;

		/**
		 * 创建者ID
		 */
		userId?: number;

		/**
		 * 姓名
		 */
		name?: string;

		/**
		 * 用户名
		 */
		username?: string;

		/**
		 * 密码
		 */
		password?: string;

		/**
		 * 密码版本, 作用是改完密码，让原来的token失效
		 */
		passwordV?: number;

		/**
		 * 昵称
		 */
		nickName?: string;

		/**
		 * 头像
		 */
		headImg?: string;

		/**
		 * 手机
		 */
		phone?: string;

		/**
		 * 邮箱
		 */
		email?: string;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 状态 0-禁用 1-启用
		 */
		status?: number;

		/**
		 * socketId
		 */
		socketId?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsArticleEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 站点ID
		 */
		siteId?: number;

		/**
		 * 栏目ID
		 */
		channelId?: number;

		/**
		 * 内容模型ID
		 */
		modelId?: number;

		/**
		 * 封面图
		 */
		cover?: string;

		/**
		 * 作者
		 */
		author?: string;

		/**
		 * 来源
		 */
		source?: string;

		/**
		 * 来源地址
		 */
		sourceUrl?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 是否置顶
		 */
		isTop?: number;

		/**
		 * 是否推荐
		 */
		isRecommend?: number;

		/**
		 * 定时发布时间
		 */
		scheduledPublishAt?: Date;

		/**
		 * 发布时间
		 */
		publishedAt?: Date;

		/**
		 * 定时下线时间
		 */
		scheduledOfflineAt?: Date;

		/**
		 * 下线时间
		 */
		offlineAt?: Date;

		/**
		 * 浏览量
		 */
		viewCount?: number;

		/**
		 * 审核备注
		 */
		reviewRemark?: string;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsChannelEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 站点ID
		 */
		siteId?: number;

		/**
		 * 父栏目ID，0为顶级
		 */
		parentId?: number;

		/**
		 * 栏目编码
		 */
		code?: string;

		/**
		 * 栏目类型
		 */
		type?: string;

		/**
		 * 内容模型ID
		 */
		modelId?: number;

		/**
		 * 列表模板
		 */
		listTemplate?: string;

		/**
		 * 详情模板
		 */
		detailTemplate?: string;

		/**
		 * 外链地址
		 */
		linkUrl?: string;

		/**
		 * 是否显示
		 */
		isShow?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsArticleSiteEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 文章ID
		 */
		articleId?: number;

		/**
		 * 目标站点ID
		 */
		siteId?: number;

		/**
		 * 目标栏目ID
		 */
		channelId?: number;

		/**
		 * 站点级SEO覆盖
		 */
		seo?: any;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 分发发布时间
		 */
		publishedAt?: Date;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsModelEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 站点ID（空=全局）
		 */
		siteId?: number;

		/**
		 * 模型名称
		 */
		name?: string;

		/**
		 * 模型编码
		 */
		code?: string;

		/**
		 * 模型类型
		 */
		type?: string;

		/**
		 * 扩展字段定义
		 */
		fields?: any;

		/**
		 * 是否系统内置
		 */
		isSystem?: number;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface CmsSiteEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 站点名称
		 */
		name?: string;

		/**
		 * 站点标识
		 */
		code?: string;

		/**
		 * 绑定域名
		 */
		domain?: string;

		/**
		 * Logo
		 */
		logo?: string;

		/**
		 * 默认语言
		 */
		defaultLang?: string;

		/**
		 * 启用语言
		 */
		langs?: any;

		/**
		 * 主题模板
		 */
		theme?: string;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 站点级SEO默认
		 */
		seo?: any;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface DictInfoEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 类型ID
		 */
		typeId?: number;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * 值
		 */
		value?: string;

		/**
		 * 排序
		 */
		orderNum?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 父ID
		 */
		parentId?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface DictTypeEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * 标识
		 */
		key?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayAccountEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 账户号
		 */
		accountNo?: string;

		/**
		 * 账户类型 1用户可用 2用户冻结 3渠道在途 4费用收入 5分账应付 6结算待付 7平台自有
		 */
		accountType?: number;

		/**
		 * 归属类型 1商户 2子商户门店 3平台
		 */
		ownerType?: number;

		/**
		 * 归属ID
		 */
		ownerId?: string;

		/**
		 * 币种
		 */
		currency?: string;

		/**
		 * 可用余额（最小单位）
		 */
		available?: BigInt;

		/**
		 * 冻结余额（最小单位）
		 */
		frozen?: BigInt;

		/**
		 * 总额=可用+冻结（最小单位，物化）
		 */
		balance?: BigInt;

		/**
		 * 乐观锁版本号
		 */
		version?: number;

		/**
		 * 状态 1正常 0停用
		 */
		status?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayApiKeyEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 商户ID
		 */
		merchantId?: string;

		/**
		 * Key 前缀（可展示）
		 */
		keyPrefix?: string;

		/**
		 * Key 的 sha256
		 */
		keyHash?: string;

		/**
		 * Secret 的 sha256
		 */
		secretHash?: string;

		/**
		 * 状态 1启用 0禁用
		 */
		status?: number;

		/**
		 * 权限（逗号分隔）
		 */
		perms?: string;

		/**
		 * 过期时间
		 */
		expireAt?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayAuditEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 操作人ID
		 */
		operatorId?: string;

		/**
		 * 操作人名称
		 */
		operatorName?: string;

		/**
		 * 操作动作
		 */
		action?: string;

		/**
		 * 目标类型
		 */
		targetType?: string;

		/**
		 * 目标ID
		 */
		targetId?: string;

		/**
		 * 变更前（脱敏）
		 */
		beforeData?: string;

		/**
		 * 变更后（脱敏）
		 */
		afterData?: string;

		/**
		 * IP
		 */
		ip?: string;

		/**
		 * 请求ID
		 */
		requestId?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayBlacklistEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 名单类型 1KYC 2AML 3自定义
		 */
		listType?: number;

		/**
		 * 匹配类型 1商户 2收款方 3证件
		 */
		matchType?: number;

		/**
		 * 匹配值
		 */
		matchValue?: string;

		/**
		 * 来源
		 */
		source?: string;

		/**
		 * 状态 1生效 0失效
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayChannelEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 渠道代码 如 creem
		 */
		code?: string;

		/**
		 * 渠道名称
		 */
		name?: string;

		/**
		 * 渠道类型 1托管收单 2钱包
		 */
		type?: number;

		/**
		 * 状态 1启用 0停用
		 */
		status?: number;

		/**
		 * 优先级 数值越小越优先
		 */
		priority?: number;

		/**
		 * 扩展配置 JSON（baseUrl/merchantId/feeConfig/revenueSplit）
		 */
		extraConfig?: string;

		/**
		 * 密钥配置（AES-256-GCM 密文，含 apiKey/webhookSecret）
		 */
		secretConfig?: string;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayCurrencyEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 币种代码 如 USD
		 */
		code?: string;

		/**
		 * 币种名称
		 */
		name?: string;

		/**
		 * 小数位 如 USD=2
		 */
		decimals?: number;

		/**
		 * 状态 1启用 0停用
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayOrderEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 平台订单号
		 */
		orderNo?: string;

		/**
		 * 业务单号
		 */
		bizNo?: string;

		/**
		 * 商户ID
		 */
		merchantId?: string;

		/**
		 * 类型 1充值 2提现 3退款 4转账
		 */
		type?: number;

		/**
		 * 订单金额（最小单位）
		 */
		amount?: BigInt;

		/**
		 * 手续费（最小单位）
		 */
		fee?: BigInt;

		/**
		 * 币种
		 */
		currency?: string;

		/**
		 * 渠道代码
		 */
		channelCode?: string;

		/**
		 * 渠道订单号
		 */
		channelOrderNo?: string;

		/**
		 * 状态 1待支付 2处理中 3成功 4失败 5已关闭
		 */
		status?: number;

		/**
		 * 请求号（幂等）
		 */
		requestNo?: string;

		/**
		 * 支付链接
		 */
		payUrl?: string;

		/**
		 * 支付时间
		 */
		paidAt?: string;

		/**
		 * 扩展信息（原始状态/渠道原文）
		 */
		extra?: string;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayReconBatchEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 批次号
		 */
		batchNo?: string;

		/**
		 * 渠道代码
		 */
		channelCode?: string;

		/**
		 * 账单日期 yyyy-MM-dd
		 */
		billDate?: string;

		/**
		 * 总笔数
		 */
		totalCount?: number;

		/**
		 * 匹配笔数
		 */
		matchedCount?: number;

		/**
		 * 差异笔数
		 */
		diffCount?: number;

		/**
		 * 匹配率（万分比 bp）
		 */
		matchRate?: number;

		/**
		 * 状态 1拉单中 2已匹配 3有差异 4已完成
		 */
		status?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayRiskRuleEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * KYC等级
		 */
		kycLevel?: number;

		/**
		 * 币种
		 */
		currency?: string;

		/**
		 * 单笔限额（最小单位）
		 */
		singleLimit?: BigInt;

		/**
		 * 日累计限额（最小单位）
		 */
		dailyLimit?: BigInt;

		/**
		 * 月累计限额（最小单位）
		 */
		monthLimit?: BigInt;

		/**
		 * 状态 1启用 0停用
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PaySettlementEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 结算单号
		 */
		settlementNo?: string;

		/**
		 * 收款方ID
		 */
		receiverId?: string;

		/**
		 * 收款方名称
		 */
		receiverName?: string;

		/**
		 * 账期开始
		 */
		periodStart?: string;

		/**
		 * 账期结束
		 */
		periodEnd?: string;

		/**
		 * 币种
		 */
		currency?: string;

		/**
		 * 应收（最小单位）
		 */
		receivable?: BigInt;

		/**
		 * 已结算（最小单位）
		 */
		settled?: BigInt;

		/**
		 * 待结算（最小单位）
		 */
		pending?: BigInt;

		/**
		 * 手续费（最小单位）
		 */
		fee?: BigInt;

		/**
		 * 状态 1待结算 2结算中 3已结算
		 */
		status?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PaySplitRuleEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 规则号
		 */
		ruleNo?: string;

		/**
		 * 规则名称
		 */
		name?: string;

		/**
		 * 作用域类型 1商户 2门店 3商品
		 */
		scopeType?: number;

		/**
		 * 作用域ID
		 */
		scopeId?: string;

		/**
		 * 状态 1启用 0停用
		 */
		status?: number;

		/**
		 * 优先级
		 */
		priority?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PayWithdrawEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 订单ID
		 */
		orderId?: number;

		/**
		 * 商户ID
		 */
		merchantId?: string;

		/**
		 * KYC等级
		 */
		kycLevel?: number;

		/**
		 * 风险命中 0无 1有
		 */
		riskHit?: number;

		/**
		 * 审核状态 1待审核 2已通过 3已驳回
		 */
		reviewStatus?: number;

		/**
		 * 审核人ID
		 */
		reviewerId?: string;

		/**
		 * 审核时间
		 */
		reviewTime?: string;

		/**
		 * 冻结凭证ID
		 */
		freezeVoucherId?: number;

		/**
		 * 提现出款金额（最小单位）
		 */
		amount?: BigInt;

		/**
		 * 手续费（最小单位）
		 */
		fee?: BigInt;

		/**
		 * 币种
		 */
		currency?: string;

		/**
		 * 渠道订单号
		 */
		channelOrderNo?: string;

		/**
		 * 结算凭证ID
		 */
		settleVoucherId?: number;

		/**
		 * 状态 2处理中 3成功 4失败 5已关闭
		 */
		status?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface PluginInfoEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * 简介
		 */
		description?: string;

		/**
		 * Key名
		 */
		keyName?: string;

		/**
		 * Hook
		 */
		hook?: string;

		/**
		 * 描述
		 */
		readme?: string;

		/**
		 * 版本
		 */
		version?: string;

		/**
		 * Logo(base64)
		 */
		logo?: string;

		/**
		 * 作者
		 */
		author?: string;

		/**
		 * 状态 0-禁用 1-启用
		 */
		status?: number;

		/**
		 * 内容
		 */
		content?: any;

		/**
		 * ts内容
		 */
		tsContent?: any;

		/**
		 * 插件的plugin.json
		 */
		pluginJson?: any;

		/**
		 * 配置
		 */
		config?: any;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface RecycleDataEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 表
		 */
		entityInfo?: any;

		/**
		 * 操作人
		 */
		userId?: number;

		/**
		 * 被删除的数据
		 */
		data?: any;

		/**
		 * 请求的接口
		 */
		url?: string;

		/**
		 * 请求参数
		 */
		params?: any;

		/**
		 * 删除数据条数
		 */
		count?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 姓名
		 */
		userName?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SaasMemberEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 站点ID
		 */
		siteId?: number;

		/**
		 * 用户名
		 */
		username?: string;

		/**
		 * 手机
		 */
		phone?: string;

		/**
		 * 邮箱
		 */
		email?: string;

		/**
		 * 昵称
		 */
		nickname?: string;

		/**
		 * 密码散列
		 */
		passwordHash?: string;

		/**
		 * 自定义资料
		 */
		profile?: any;

		/**
		 * 状态
		 */
		status?: number;

		/**
		 * 最后登录时间
		 */
		lastLoginTime?: Date;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SpaceInfoEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 地址
		 */
		url?: string;

		/**
		 * 类型
		 */
		type?: string;

		/**
		 * 分类ID
		 */
		classifyId?: number;

		/**
		 * 文件id
		 */
		fileId?: string;

		/**
		 * 文件名
		 */
		name?: string;

		/**
		 * 文件大小
		 */
		size?: number;

		/**
		 * 文档版本
		 */
		version?: number;

		/**
		 * 文件位置
		 */
		key?: string;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface SpaceTypeEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 类别名称
		 */
		name?: string;

		/**
		 * 父分类ID
		 */
		parentId?: number;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

		/**
		 * 任意键值
		 */
		[key: string]: any;
	}

	interface TaskInfoEntity {
		/**
		 * ID
		 */
		id?: number;

		/**
		 * 任务ID
		 */
		jobId?: string;

		/**
		 * 任务配置
		 */
		repeatConf?: string;

		/**
		 * 名称
		 */
		name?: string;

		/**
		 * cron
		 */
		cron?: string;

		/**
		 * 最大执行次数 不传为无限次
		 */
		limit?: number;

		/**
		 * 每间隔多少毫秒执行一次 如果cron设置了 这项设置就无效
		 */
		every?: number;

		/**
		 * 备注
		 */
		remark?: string;

		/**
		 * 状态 0-停止 1-运行
		 */
		status?: number;

		/**
		 * 开始时间
		 */
		startDate?: Date;

		/**
		 * 结束时间
		 */
		endDate?: Date;

		/**
		 * 数据
		 */
		data?: string;

		/**
		 * 执行的service实例ID
		 */
		service?: string;

		/**
		 * 状态 0-系统 1-用户
		 */
		type?: number;

		/**
		 * 下一次执行时间
		 */
		nextRunTime?: Date;

		/**
		 * 状态 0-cron 1-时间间隔
		 */
		taskType?: number;

		/**
		 * undefined
		 */
		lastExecuteTime?: Date;

		/**
		 * undefined
		 */
		lockExpireTime?: Date;

		/**
		 * 创建时间
		 */
		createTime?: string;

		/**
		 * 更新时间
		 */
		updateTime?: string;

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

	interface CmsDistributionPageResponse {
		pagination: PagePagination;
		list: CmsArticleSiteEntity[];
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

	interface SaasMemberPageResponse {
		pagination: PagePagination;
		list: SaasMemberEntity[];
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

	interface AiApikey {
		/**
		 * 重置平台Key
		 */
		regenerate(data?: any): Promise<any>;

		/**
		 * 启用停用平台Key
		 */
		setStatus(data?: any): Promise<any>;

		/**
		 * 生成平台Key
		 */
		create(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiApiKeyEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiApiKeyEntity[]>;

		/**
		 * 分页查询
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
		 * 拉取上游模型
		 */
		pullModels(data?: any): Promise<any>;

		/**
		 * 同步上游剩余额度
		 */
		syncQuota(data?: any): Promise<any>;

		/**
		 * 启用停用渠道
		 */
		setStatus(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 测试渠道连通性
		 */
		test(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiChannelEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiChannelEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<AiChannelPageResponse>;

		/**
		 * 新增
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
		 * 概览大盘
		 */
		overview(data?: any): Promise<any>;

		/**
		 * 概览大盘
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
		 * 分页查询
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiMemberEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiMemberEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<AiMemberPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiModelEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiModelEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<AiModelPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiProviderEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiProviderEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<AiProviderPageResponse>;

		/**
		 * 新增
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
		 * 用量报表
		 */
		usage(data?: any): Promise<any>;

		/**
		 * 用量报表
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
		 * 路由预览
		 */
		preview(data?: any): Promise<any>;

		/**
		 * 路由预览
		 */
		preview(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 路由排序
		 */
		sort(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiRouteEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiRouteEntity[]>;

		/**
		 * 分页查询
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<AiTeamEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<AiTeamEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<AiTeamPageResponse>;

		/**
		 * 新增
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
		 * 获取模块目录结构
		 */
		getModuleTree(data?: any): Promise<any>;

		/**
		 * 创建代码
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
		 * 修改个人信息
		 */
		personUpdate(data?: any): Promise<any>;

		/**
		 * 文件上传模式
		 */
		uploadMode(data?: any): Promise<any>;

		/**
		 * 权限与菜单
		 */
		permmenu(data?: any): Promise<any>;

		/**
		 * 编程
		 */
		program(data?: any): Promise<any>;

		/**
		 * 个人信息
		 */
		person(data?: any): Promise<any>;

		/**
		 * 文件上传
		 */
		upload(data?: any): Promise<any>;

		/**
		 * 退出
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
		 * 刷新token
		 */
		refreshToken(data?: any): Promise<any>;

		/**
		 * 验证码
		 */
		captcha(data?: any): Promise<any>;

		/**
		 * 登录
		 */
		login(data?: any): Promise<any>;

		/**
		 * 获得网页内容的参数值
		 */
		html(data?: any): Promise<any>;

		/**
		 * 实体信息与路径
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 排序
		 */
		order(data?: any): Promise<any>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<BaseSysDepartmentEntity[]>;

		/**
		 * 新增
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
		 * 日志保存时间
		 */
		setKeep(data?: any): Promise<any>;

		/**
		 * 获得日志保存时间
		 */
		getKeep(data?: any): Promise<any>;

		/**
		 * 清理
		 */
		clear(data?: any): Promise<any>;

		/**
		 * 分页查询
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
		 * 创建代码
		 */
		create(data?: any): Promise<any>;

		/**
		 * 导出
		 */
		export(data?: any): Promise<any>;

		/**
		 * 导入
		 */
		import(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 解析
		 */
		parse(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<BaseSysMenuEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<BaseSysMenuEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<BaseSysMenuPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 获得网页内容的参数值
		 */
		html(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<BaseSysParamEntity>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<BaseSysParamPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<BaseSysRoleEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<BaseSysRoleEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<BaseSysRolePageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 移动部门
		 */
		move(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<BaseSysUserEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<BaseSysUserEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<BaseSysUserPageResponse>;

		/**
		 * 新增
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
		 * 审核工作台-待审队列
		 */
		queue(data?: any): Promise<any>;

		/**
		 * 审核工作台-各状态数量
		 */
		stats(data?: any): Promise<any>;

		/**
		 * 审核工作台-批量通过/驳回
		 */
		batch(data?: any): Promise<any>;

		/**
		 * 状态流转
		 */
		transition(data?: any): Promise<any>;

		/**
		 * 分发到多站点
		 */
		distribute(data?: any): Promise<any>;

		/**
		 * 版本历史
		 */
		versions(data?: any): Promise<any>;

		/**
		 * 回滚版本
		 */
		rollback(data?: any): Promise<any>;

		/**
		 * 文章详情（含翻译与分发）
		 */
		detail(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 保存文章（含多语言翻译）
		 */
		save(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<CmsArticleEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<CmsArticleEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<CmsArticlePageResponse>;

		/**
		 * 新增
		 */
		add(data?: any): Promise<any>;

		/**
		 * 权限标识
		 */
		permission: {
			queue: string;
			stats: string;
			batch: string;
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
			queue: boolean;
			stats: boolean;
			batch: boolean;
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
		 * 栏目详情（含翻译）
		 */
		detail(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 保存栏目（含多语言翻译）
		 */
		save(data?: any): Promise<any>;

		/**
		 * 栏目树
		 */
		tree(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<CmsChannelEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<CmsChannelEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<CmsChannelPageResponse>;

		/**
		 * 新增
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

	interface CmsDistribution {
		/**
		 * 分发记录分页（含文章标题与站点名）
		 */
		page(data?: any): Promise<CmsDistributionPageResponse>;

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

	interface CmsModel {
		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<CmsModelEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<CmsModelEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<CmsModelPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<CmsSiteEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<CmsSiteEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<CmsSitePageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 获得所有字典类型
		 */
		types(data?: any): Promise<any>;

		/**
		 * 获得字典数据
		 */
		data(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<DictInfoEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<DictInfoEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<DictInfoPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<DictTypeEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<DictTypeEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<DictTypePageResponse>;

		/**
		 * 新增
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
		 * 账户余额
		 */
		balances(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayAccountEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayAccountEntity[]>;

		/**
		 * 分页查询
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
		 * 禁用 API Key
		 */
		revoke(data?: any): Promise<any>;

		/**
		 * 签发 API Key（明文仅返回一次）
		 */
		issue(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayApiKeyEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayApiKeyEntity[]>;

		/**
		 * 分页查询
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
		 * 单个信息
		 */
		info(data?: any): Promise<PayAuditEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayAuditEntity[]>;

		/**
		 * 分页查询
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayBlacklistEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayBlacklistEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PayBlacklistPageResponse>;

		/**
		 * 新增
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
		 * 设置渠道密钥（AES 加密存储）
		 */
		setSecret(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 测试渠道连通性
		 */
		test(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayChannelEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayChannelEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PayChannelPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayCurrencyEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayCurrencyEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PayCurrencyPageResponse>;

		/**
		 * 新增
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
		 * 订单凭证链
		 */
		credentialChain(data?: any): Promise<any>;

		/**
		 * 主动查单同步
		 */
		sync(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayOrderEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayOrderEntity[]>;

		/**
		 * 分页查询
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
		 * 日终试算平衡
		 */
		trialBalance(data?: any): Promise<any>;

		/**
		 * 处理差错
		 */
		handleDiff(data?: any): Promise<any>;

		/**
		 * 导入渠道账单并匹配
		 */
		import(data?: any): Promise<any>;

		/**
		 * 重新匹配批次
		 */
		match(data?: any): Promise<any>;

		/**
		 * 批次差错池
		 */
		diffs(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayReconBatchEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayReconBatchEntity[]>;

		/**
		 * 分页查询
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
		 * 风险事件列表
		 */
		events(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 风控试算
		 */
		check(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayRiskRuleEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayRiskRuleEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PayRiskPageResponse>;

		/**
		 * 新增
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
		 * 结算确认
		 */
		confirm(data?: any): Promise<any>;

		/**
		 * 生成结算单
		 */
		create(data?: any): Promise<any>;

		/**
		 * 打款完成
		 */
		payout(data?: any): Promise<any>;

		/**
		 * 导出结算单（按商户与周期）
		 */
		export(data?: any): Promise<any>;

		/**
		 * 结算明细
		 */
		items(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PaySettlementEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PaySettlementEntity[]>;

		/**
		 * 分页查询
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
		 * 校验分账合计（差额≠0 不允许保存）
		 */
		validate(data?: any): Promise<any>;

		/**
		 * 对订单执行分账
		 */
		execute(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 规则明细
		 */
		items(data?: any): Promise<any>;

		/**
		 * 保存规则（含明细，校验合计）
		 */
		save(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PaySplitRuleEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PaySplitRuleEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PaySplitRulePageResponse>;

		/**
		 * 新增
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
		 * 审核通过
		 */
		approve(data?: any): Promise<any>;

		/**
		 * 审核驳回（解冻）
		 */
		reject(data?: any): Promise<any>;

		/**
		 * 打款出款
		 */
		payout(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PayWithdrawEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PayWithdrawEntity[]>;

		/**
		 * 分页查询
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
		 * 概览统计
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
		 * 安装插件
		 */
		install(data?: any): Promise<any>;

		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<PluginInfoEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<PluginInfoEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<PluginInfoPageResponse>;

		/**
		 * 新增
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
		 * 恢复数据
		 */
		restore(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<RecycleDataEntity>;

		/**
		 * 分页查询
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

	interface SaasMember {
		/**
		 * resetPassword
		 */
		resetPassword(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<SaasMemberEntity>;

		/**
		 * 分页查询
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

	interface SpaceInfo {
		/**
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<SpaceInfoEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<SpaceInfoEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<SpaceInfoPageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<SpaceTypeEntity>;

		/**
		 * 列表查询
		 */
		list(data?: any): Promise<SpaceTypeEntity[]>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<SpaceTypePageResponse>;

		/**
		 * 新增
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
		 * 删除
		 */
		delete(data?: any): Promise<any>;

		/**
		 * 修改
		 */
		update(data?: any): Promise<any>;

		/**
		 * 开始
		 */
		start(data?: any): Promise<any>;

		/**
		 * 执行一次
		 */
		once(data?: any): Promise<any>;

		/**
		 * 停止
		 */
		stop(data?: any): Promise<any>;

		/**
		 * 单个信息
		 */
		info(data?: any): Promise<TaskInfoEntity>;

		/**
		 * 分页查询
		 */
		page(data?: any): Promise<TaskInfoPageResponse>;

		/**
		 * 日志
		 */
		log(data?: any): Promise<any>;

		/**
		 * 新增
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

	type DictKey = "cms_lang";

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
		cms: {
			article: CmsArticle;
			channel: CmsChannel;
			distribution: CmsDistribution;
			model: CmsModel;
			site: CmsSite;
		};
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
		saas: { member: SaasMember };
		space: { info: SpaceInfo; type: SpaceType };
		task: { info: TaskInfo };
	};
}
