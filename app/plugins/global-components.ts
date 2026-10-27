import PageHeader from '~/components/PageHeader.vue'
import SectionHeader from '~/components/SectionHeader.vue'
import Breadcrumb from '~/components/Breadcrumb.vue'
import AppButton from '~/components/AppButton.vue'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.component('PageHeader', PageHeader)
  nuxtApp.vueApp.component('SectionHeader', SectionHeader)
  nuxtApp.vueApp.component('Breadcrumb', Breadcrumb)
  nuxtApp.vueApp.component('AppButton', AppButton)
})
