<template>
	<div v-if="loading" class="ag-state" role="status">{{ t('agent.loading') }}</div>
	<div v-else-if="error" class="ag-state ag-state--error" role="alert">
		<span>{{ error }}</span>
		<button v-if="retry" type="button" class="ag-btn" @click="$emit('retry')">{{ t('agent.retry') }}</button>
	</div>
	<div v-else-if="empty" class="ag-state">
		<span>{{ empty }}</span>
		<slot />
	</div>
</template>

<script setup>
import { t } from '../common/i18n.js';

defineProps({
	loading: { type: Boolean, default: false },
	error: { type: String, default: '' },
	// Message shown when there is nothing to list; leave blank when content exists.
	empty: { type: String, default: '' },
	retry: { type: Boolean, default: true },
});
defineEmits(['retry']);
</script>
