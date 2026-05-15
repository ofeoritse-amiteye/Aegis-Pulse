<script setup lang="ts">
withDefaults(
  defineProps<{
    eyebrow?: string
    title?: string
    subtitle?: string
    padded?: boolean
  }>(),
  {
    eyebrow: undefined,
    title: undefined,
    subtitle: undefined,
    padded: true,
  },
)
</script>

<template>
  <article class="panel-card" :class="{ 'panel-card--flush': !padded }">
    <header
      v-if="
        eyebrow ||
        title ||
        subtitle ||
        $slots.actions ||
        $slots['header-center']
      "
      class="panel-card__header"
    >
      <div class="panel-card__heading">
        <p v-if="eyebrow" class="panel-card__eyebrow">{{ eyebrow }}</p>

        <div
          v-if="title || $slots['header-center'] || $slots.actions"
          class="panel-card__title-row"
          :class="{
            'panel-card__title-row--triple':
              Boolean(title) &&
              Boolean($slots['header-center']) &&
              Boolean($slots.actions),
          }"
        >
          <h2 v-if="title" class="panel-card__title">{{ title }}</h2>
          <div v-if="$slots['header-center']" class="panel-card__header-center">
            <slot name="header-center" />
          </div>
          <div v-if="$slots.actions" class="panel-card__actions">
            <slot name="actions" />
          </div>
        </div>

        <p v-if="subtitle" class="panel-card__subtitle">{{ subtitle }}</p>
      </div>
    </header>

    <div class="panel-card__body" :class="{ 'panel-card__body--flush': !padded }">
      <slot />
    </div>
  </article>
</template>
