<script setup lang="ts">
import { NCard } from 'naive-ui'
import AppHeaderMobile from './header/AppHeaderMobile.vue'
import AppHeaderDesktop from './header/AppHeaderDesktop.vue'

defineProps<{
  isMobile: boolean
  mobileMenuOptions: Array<Record<string, unknown>>
  isVscodeLaunchEmbed: boolean
  isDark: boolean
}>()

const emit = defineEmits<{
  'open-task-drawer': []
  'select-mobile-menu': [key: string]
  'open-settings': []
  'open-about': []
  'toggle-theme': []
}>()
</script>

<template>
  <n-card size="small" :bordered="false" content-style="padding: 8px 16px">
    <app-header-mobile
      v-if="isMobile"
      :mobile-menu-options="mobileMenuOptions"
      @open-task-drawer="emit('open-task-drawer')"
      @select-mobile-menu="emit('select-mobile-menu', $event)"
    />

    <app-header-desktop
      v-else
      :is-vscode-launch-embed="isVscodeLaunchEmbed"
      :is-dark="isDark"
      @open-settings="emit('open-settings')"
      @open-about="emit('open-about')"
      @toggle-theme="emit('toggle-theme')"
    />
  </n-card>
</template>
