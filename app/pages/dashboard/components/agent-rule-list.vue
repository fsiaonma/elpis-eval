<template>
	<div>
		<ul class="ag-rules">
			<li v-for="item in result.rules" :key="item.rule" class="ag-rule">
				<div class="ag-rule-head">
					<span class="ag-badge" :class="`ag-tone-${item.status}`">{{ verdictText(item.status) }}</span>
					<strong>{{ ruleText(item.rule) }}</strong>
					<span v-if="changed(item)" class="ag-rule-changed">{{ t('agent.ruleChanged') }}</span>
				</div>
				<p v-if="Array.isArray(item.expected)" class="ag-rule-line">
					{{ t('agent.expected') }}:
					<span class="ev-mono">{{ item.expected.join(t('common.listSep')) }}</span>
				</p>
				<p v-if="item.reason" class="ag-rule-line ag-rule-reason" :class="`ag-tone-${item.status}`">
					{{ reasonText(item.reason) }}
				</p>
				<template v-if="usesSteps(item.rule) && item.reason !== 'missing_record' && item.reason !== 'missing_steps'">
					<p class="ag-rule-line">{{ t('agent.evidence') }}:
						<span v-if="!item.evidence.length">{{ t('agent.evidenceNone') }}</span>
					</p>
					<ul v-if="item.evidence.length" class="ag-evidence">
						<li v-for="(call, index) in item.evidence" :key="index">
							<span class="ev-mono">{{ call.path }}</span>
							<span>{{ call.type }}</span>
							<span class="ev-mono">{{ call.name }}</span>
							<span v-if="call.errorCode" class="ev-mono ag-ev-bad">{{ call.errorCode }}</span>
							<span v-else class="ag-ev-ok">{{ t('agent.callOk') }}</span>
						</li>
					</ul>
				</template>
			</li>
		</ul>
		<p v-if="result.outputLength !== undefined || !noRecord" class="ag-rule-line">
			{{ result.outputLength === undefined ? t('agent.outputNone') : t('agent.outputLength', { n: result.outputLength }) }}
		</p>
	</div>
</template>

<script setup>
import { computed } from 'vue';
import { t } from '../common/i18n.js';
import { reasonText, ruleText, verdictText } from '../common/labels.js';

const props = defineProps({
	// AgentResult of one case.
	result: { type: Object, required: true },
	// The same case in the other report; rules whose status differs are flagged.
	other: { type: Object, default: null },
});

// A case without any run record already says so on every rule.
const noRecord = computed(() => props.result.rules.some((rule) => rule.reason === 'missing_record'));
const usesSteps = (rule) => rule === 'stepsCalled' || rule === 'stepsSucceeded';

function changed(item) {
	const match = props.other?.rules.find((rule) => rule.rule === item.rule);
	return Boolean(match) && match.status !== item.status;
}
</script>
