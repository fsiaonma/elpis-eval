<template>
	<span class="brand-mark">
		<svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
			<rect width="32" height="32" rx="8" fill="var(--ev-primary, #2ec4b6)" />
			<g
				fill="none"
				stroke="var(--ev-bg, #0c0e10)"
				stroke-width="2.6"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M24 16a8 8 0 1 1-4.62-7.25" />
				<path d="M12 15.8l2.8 2.8L23.6 9.8" />
			</g>
		</svg>
		<span v-if="!iconOnly" class="name">{{ label }}</span>
	</span>
</template>

<script setup>
defineProps({
	label: { type: String, default: 'Elpis Eval' },
	size: { type: Number, default: 22 },
	iconOnly: { type: Boolean, default: false },
});
</script>

<style scoped>
.brand-mark {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	color: var(--ev-text, #eef3f6);
	white-space: nowrap;
}

.brand-mark svg {
	flex: none;
	display: block;
}

.name {
	font-size: 14px;
	font-weight: 650;
	letter-spacing: -0.01em;
}
</style>
