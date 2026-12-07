import { ref } from 'vue';
import { useCool } from '/@/cool';

/**
 * 站点选择共享状态（全局常显切换器）
 */
const sites = ref<any[]>([]);
const currentId = ref<number | null>(null);
let loaded = false;

export function useCmsSite() {
	const { service } = useCool();

	async function load(force = false) {
		if (loaded && !force) {
			return sites.value;
		}
		try {
			const res = await (service as any).cms.site.page({
				page: 1,
				size: 200,
				order: 'orderNum',
				sort: 'asc'
			});
			sites.value = res?.list || [];
			if (!currentId.value && sites.value.length) {
				currentId.value = sites.value[0].id;
			}
			loaded = true;
		} catch (e) {
			sites.value = [];
		}
		return sites.value;
	}

	function setSite(id: number) {
		currentId.value = id;
	}

	return { sites, currentId, load, setSite };
}
