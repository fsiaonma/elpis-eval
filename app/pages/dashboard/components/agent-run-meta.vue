<template>
	<dl class="ag-meta">
		<div v-for="item in items" :key="item.label">
			<dt>{{ item.label }}</dt>
			<dd :class="{ 'ev-mono': item.mono }" :title="item.title">{{ item.value }}</dd>
		</div>
	</dl>
</template>

<script setup>
import { computed } from 'vue';
import { formatTime } from '../common/format.js';
import { t } from '../common/i18n.js';

const props = defineProps({
	// AgentRun or AgentReport.
	run: { type: Object, required: true },
	// Adds scorer, snapshot and report ID for the full report header.
	detailed: { type: Boolean, default: false },
});

const items = computed(() => {
	const { run } = props;
	const given = (value) => value || t('agent.notProvided');
	const list = [
		{ label: t('agent.project'), value: run.projectName },
		{ label: t('agent.suite'), value: run.suite },
		{ label: t('agent.variant'), value: run.variant.label },
		{ label: t('agent.model'), value: given(run.variant.model) },
		{ label: t('agent.promptVersion'), value: given(run.variant.promptVersion) },
		{ label: t('agent.agentVersion'), value: given(run.variant.agentVersion) },
		{ label: t('agent.createdAt'), value: formatTime(run.createdAt) },
	];
	if (props.detailed) {
		list.push(
			{ label: t('agent.scorer'), value: run.scorer, mono: true },
			{ label: t('agent.snapshot'), value: String(run.snapshot).slice(0, 12), title: run.snapshot, mono: true },
			{ label: t('agent.runId'), value: run.runId, mono: true },
		);
	}
	return list;
});
</script>
