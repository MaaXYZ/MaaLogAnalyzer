<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { MergedRecognitionItem } from '../../types'
import {
  buildRecognitionRounds,
  groupRecognitionRounds,
  type RecognitionRound,
  type RecognitionRoundGroup,
} from './recognitionRoundState'

const props = defineProps<{
  items: MergedRecognitionItem[]
  fullyUnrecognizedRoundIndexes: ReadonlySet<number>
  selectedAttemptIndex?: number
  expanded: boolean
}>()

defineSlots<{
  default(props: { items: MergedRecognitionItem[] }): unknown
}>()

const rounds = computed(() =>
  buildRecognitionRounds(props.items, props.fullyUnrecognizedRoundIndexes),
)
const selectedRoundIndex = computed(
  () =>
    rounds.value.find((round) =>
      round.items.some(
        (item) => item.attemptIndex != null && item.attemptIndex === props.selectedAttemptIndex,
      ),
    )?.index ?? null,
)
const groups = computed(() => groupRecognitionRounds(rounds.value, selectedRoundIndex.value))
const lastRoundIndex = computed(() => rounds.value[rounds.value.length - 1]?.index ?? null)
const expandedRounds = ref(new Map<number, boolean>())
const expandedGroups = ref(new Map<string, boolean>())

const isRoundOpen = (round: RecognitionRound): boolean =>
  expandedRounds.value.get(round.index!) ??
  (round.index === lastRoundIndex.value ||
    round.index === selectedRoundIndex.value ||
    round.state === '命中' ||
    round.state === '识别中')

const onRoundToggle = (round: RecognitionRound, event: Event) => {
  const open = (event.currentTarget as HTMLDetailsElement).open
  if (open !== isRoundOpen(round)) expandedRounds.value.set(round.index!, open)
}
const isGroupOpen = (group: RecognitionRoundGroup): boolean =>
  !group.isGroup || expandedGroups.value.get(group.key) === true
const onGroupToggle = (group: RecognitionRoundGroup, event: Event) => {
  if (event.target !== event.currentTarget || !group.isGroup) return
  const open = (event.currentTarget as HTMLDetailsElement).open
  if (open !== isGroupOpen(group)) expandedGroups.value.set(group.key, open)
}

watch(
  () => props.selectedAttemptIndex,
  () => {
    if (selectedRoundIndex.value != null) expandedRounds.value.set(selectedRoundIndex.value, true)
  },
  { immediate: true },
)
</script>

<template>
  <div class="recognition-rounds">
    <slot
      v-if="!expanded"
      :items="
        items.filter(
          (item) =>
            !item.isRoundSeparator && (item.status === 'success' || item.status === 'running'),
        )
      "
    />
    <template v-else>
      <component
        :is="group.isGroup ? 'details' : 'div'"
        v-for="group in groups"
        :key="group.key"
        :class="{ 'recognition-round-group': group.isGroup }"
        :open="group.isGroup ? isGroupOpen(group) : undefined"
        @toggle="onGroupToggle(group, $event)"
      >
        <summary v-if="group.isGroup" class="round-summary">
          <span class="round-heading">
            <span
              >第 {{ group.rounds[0].index }}–{{
                group.rounds[group.rounds.length - 1].index
              }}
              轮</span
            >
            <span class="round-meta">均未命中 · {{ group.rounds.length }} 轮</span>
          </span>
        </summary>
        <div v-if="isGroupOpen(group)" :class="{ 'round-group-content': group.isGroup }">
          <template v-for="round in group.rounds" :key="round.index ?? 'ungrouped'">
            <slot v-if="round.index == null" :items="round.items" />
            <details
              v-else
              class="recognition-round"
              :class="{ 'round-selected': round.index === selectedRoundIndex }"
              :data-round-index="round.index"
              :open="isRoundOpen(round)"
              @toggle="onRoundToggle(round, $event)"
            >
              <summary class="round-summary">
                <span class="round-heading">
                  <span>第 {{ round.index }} 轮</span>
                  <span class="round-meta"
                    >{{ round.state }} · {{ round.attemptCount }} 次识别</span
                  >
                  <span v-if="round.index === selectedRoundIndex" class="round-cue">当前定位</span>
                  <span v-else-if="round.index === lastRoundIndex" class="round-cue">最后一轮</span>
                </span>
              </summary>
              <slot v-if="isRoundOpen(round)" :items="round.items" />
            </details>
          </template>
        </div>
      </component>
    </template>
  </div>
</template>

<style scoped>
.recognition-rounds {
  min-width: 0;
}
.recognition-round-group,
.recognition-round {
  margin-block: 4px;
}
.round-summary {
  padding: 8px;
  min-height: 36px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.round-summary::marker {
  color: var(--app-status-neutral-text);
}
.round-heading {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  width: calc(100% - 20px);
  vertical-align: top;
}
.round-meta {
  color: var(--app-status-neutral-text);
  font-size: 12px;
}
.round-cue {
  color: var(--app-status-warning-text);
  font-size: 12px;
}
.recognition-round-group > .round-summary,
.round-summary:hover {
  background: color-mix(in srgb, var(--app-status-neutral-text) 8%, transparent);
}
.round-summary:focus-visible {
  outline: 2px solid var(--app-focus-ring);
  outline-offset: 2px;
}
.round-group-content {
  margin-left: 12px;
  padding-left: 4px;
  border-left: 1px solid var(--n-border-color, var(--line));
}
.round-selected > .round-summary {
  background: color-mix(in srgb, var(--app-status-warning-text) 12%, transparent);
}
@media (max-width: 768px), (pointer: coarse) {
  .round-summary {
    min-height: 44px;
    padding-block: 11px;
  }
}
</style>
