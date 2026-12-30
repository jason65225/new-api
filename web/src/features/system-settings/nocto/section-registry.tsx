/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import type { SiteSettings } from '../types'
import { createSectionRegistry } from '../utils/section-registry'
import { NoctoSettingsSection } from './nocto-settings-section'

export type NoctoSettings = SiteSettings & {
  NoctoContactEmail: string
  NoctoContactTelegram: string
  NoctoContactGithub: string
  NoctoContactDiscord: string
  NoctoContactX: string
  NoctoEnterpriseEmail: string
  NoctoEnterpriseTelegram: string
  NoctoWalletTopupPresets: string
  NoctoWalletMinTopup: string
  NoctoBrandCopyright: string
  NoctoLegalEmail: string
  NoctoAnnouncementEnabled: string
  NoctoAnnouncementText: string
  NoctoAnnouncementLink: string
  NoctoUserAccessTokensEnabled: string
}

export function buildNoctoApiBaseUrlSection(
  settings: Pick<NoctoSettings, 'ApiBaseUrl'>
) {
  return (
      <NoctoSettingsSection
        title='API Base URL'
        intro='This public base URL drives /docs and Console example base URLs. Leave it empty to fall back to Server Address, then the current site origin.'
        fields={[
          {
            key: 'ApiBaseUrl',
            label: 'API Base URL',
            placeholder: 'https://yourdomain.com',
            description:
              'Used by /docs and Console examples. If empty, Server Address is used, then the browser origin.',
          },
        ]}
        values={{ ApiBaseUrl: settings.ApiBaseUrl }}
      />
  )
}

export function buildNoctoContactSection(
  settings: Pick<
    NoctoSettings,
    | 'NoctoContactEmail'
    | 'NoctoContactTelegram'
    | 'NoctoContactGithub'
    | 'NoctoContactDiscord'
    | 'NoctoContactX'
    | 'NoctoEnterpriseEmail'
    | 'NoctoEnterpriseTelegram'
  >
) {
  return (
      <NoctoSettingsSection
        title='Contact'
        intro='These channels appear on /contact and in the public footer. Leave a regular channel empty to hide it.'
        fields={[
          {
            key: 'NoctoContactEmail',
            label: 'Business and support email',
            placeholder: 'noctoapi@gmail.com',
          },
          {
            key: 'NoctoContactTelegram',
            label: 'Telegram',
            placeholder: '@noctoapi',
          },
          {
            key: 'NoctoContactGithub',
            label: 'GitHub Developer Hub',
            placeholder: 'https://github.com/NoCtoApi',
          },
          {
            key: 'NoctoContactDiscord',
            label: 'Discord community',
            placeholder: 'https://discord.gg/er6jfuvgh',
          },
          {
            key: 'NoctoContactX',
            label: 'X / Twitter',
            placeholder: '@noctoapi',
          },
          {
            key: 'NoctoEnterpriseEmail',
            label: 'Enterprise email',
            description:
              'Falls back to the main support email when left blank.',
          },
          {
            key: 'NoctoEnterpriseTelegram',
            label: 'Enterprise Telegram',
            description:
              'Falls back to the main Telegram channel when left blank.',
          },
        ]}
        values={{
          NoctoContactEmail: settings.NoctoContactEmail,
          NoctoContactTelegram: settings.NoctoContactTelegram,
          NoctoContactGithub: settings.NoctoContactGithub,
          NoctoContactDiscord: settings.NoctoContactDiscord,
          NoctoContactX: settings.NoctoContactX,
          NoctoEnterpriseEmail: settings.NoctoEnterpriseEmail,
          NoctoEnterpriseTelegram: settings.NoctoEnterpriseTelegram,
        }}
      />
  )
}

export function buildNoctoWalletSection(
  settings: Pick<NoctoSettings, 'NoctoWalletTopupPresets' | 'NoctoWalletMinTopup'>
) {
  return (
      <NoctoSettingsSection
        title='Wallet top-up'
        intro='Preset amounts and the minimum top-up used by the wallet page. Online payment uses the configured payment gateway.'
        fields={[
          {
            key: 'NoctoWalletTopupPresets',
            label: 'Preset top-up amounts',
            placeholder: '10,50,100,500',
            description:
              'Comma-separated USD amounts shown on the wallet page. Decimals up to 2 places are allowed, for example 0.5.',
          },
          {
            key: 'NoctoWalletMinTopup',
            label: 'Minimum top-up amount',
            placeholder: '0.10',
            description: 'USD amount with at most 2 decimal places, for example 0.10.',
          },
        ]}
        values={{
          NoctoWalletTopupPresets: settings.NoctoWalletTopupPresets,
          NoctoWalletMinTopup: settings.NoctoWalletMinTopup,
        }}
      />
  )
}

export function buildNoctoBrandSection(
  settings: Pick<
    NoctoSettings,
    | 'NoctoBrandCopyright'
    | 'NoctoLegalEmail'
    | 'NoctoAnnouncementEnabled'
    | 'NoctoAnnouncementText'
    | 'NoctoAnnouncementLink'
  >
) {
  return (
      <NoctoSettingsSection
        title='Brand and announcement'
        intro='Footer copyright, legal email, and an optional site-wide announcement bar.'
        fields={[
          {
            key: 'NoctoBrandCopyright',
            label: 'Footer copyright entity',
            placeholder: '© 2026 Nocto',
          },
          {
            key: 'NoctoLegalEmail',
            label: 'Legal email',
            placeholder: 'legal@noctoapi.com',
          },
          {
            key: 'NoctoAnnouncementEnabled',
            label: 'Show announcement bar',
            type: 'switch',
          },
          {
            key: 'NoctoAnnouncementText',
            label: 'Announcement text',
            type: 'textarea',
          },
          {
            key: 'NoctoAnnouncementLink',
            label: 'Announcement link',
            placeholder: 'https://',
          },
        ]}
        values={{
          NoctoBrandCopyright: settings.NoctoBrandCopyright,
          NoctoLegalEmail: settings.NoctoLegalEmail,
          NoctoAnnouncementEnabled: settings.NoctoAnnouncementEnabled,
          NoctoAnnouncementText: settings.NoctoAnnouncementText,
          NoctoAnnouncementLink: settings.NoctoAnnouncementLink,
        }}
      />
  )
}

export function buildNoctoAccessTokensSection(
  settings: Pick<NoctoSettings, 'NoctoUserAccessTokensEnabled'>
) {
  return (
      <NoctoSettingsSection
        title='User access tokens'
        intro='When this is off, users cannot see or create dashboard access tokens. Existing tokens keep working until they expire or are revoked.'
        fields={[
          {
            key: 'NoctoUserAccessTokensEnabled',
            label: 'Allow users to manage access tokens',
            type: 'switch',
          },
        ]}
        values={{
          NoctoUserAccessTokensEnabled: settings.NoctoUserAccessTokensEnabled,
        }}
      />
  )
}

const NOCTO_SECTIONS = [
  {
    id: 'api-base-url',
    titleKey: 'API Base URL',
    build: (settings: NoctoSettings) => (
      <NoctoSettingsSection
        title='API Base URL'
        intro='This public base URL drives /docs and Console example base URLs. Leave it empty to fall back to Server Address, then the current site origin.'
        fields={[
          {
            key: 'ApiBaseUrl',
            label: 'API Base URL',
            placeholder: 'https://yourdomain.com',
            description:
              'Used by /docs and Console examples. If empty, Server Address is used, then the browser origin.',
          },
        ]}
        values={{ ApiBaseUrl: settings.ApiBaseUrl }}
      />
    ),
  },
  {
    id: 'contact',
    titleKey: 'Contact',
    build: (settings: NoctoSettings) => (
      <NoctoSettingsSection
        title='Contact'
        intro='These channels appear on /contact and in the public footer. Leave a regular channel empty to hide it.'
        fields={[
          {
            key: 'NoctoContactEmail',
            label: 'Business and support email',
            placeholder: 'noctoapi@gmail.com',
          },
          {
            key: 'NoctoContactTelegram',
            label: 'Telegram',
            placeholder: '@noctoapi',
          },
          {
            key: 'NoctoContactGithub',
            label: 'GitHub Developer Hub',
            placeholder: 'https://github.com/NoCtoApi',
          },
          {
            key: 'NoctoContactDiscord',
            label: 'Discord community',
            placeholder: 'https://discord.gg/er6jfuvgh',
          },
          {
            key: 'NoctoContactX',
            label: 'X / Twitter',
            placeholder: '@noctoapi',
          },
          {
            key: 'NoctoEnterpriseEmail',
            label: 'Enterprise email',
            description:
              'Falls back to the main support email when left blank.',
          },
          {
            key: 'NoctoEnterpriseTelegram',
            label: 'Enterprise Telegram',
            description:
              'Falls back to the main Telegram channel when left blank.',
          },
        ]}
        values={{
          NoctoContactEmail: settings.NoctoContactEmail,
          NoctoContactTelegram: settings.NoctoContactTelegram,
          NoctoContactGithub: settings.NoctoContactGithub,
          NoctoContactDiscord: settings.NoctoContactDiscord,
          NoctoContactX: settings.NoctoContactX,
          NoctoEnterpriseEmail: settings.NoctoEnterpriseEmail,
          NoctoEnterpriseTelegram: settings.NoctoEnterpriseTelegram,
        }}
      />
    ),
  },
  {
    id: 'wallet',
    titleKey: 'Wallet top-up',
    build: (settings: NoctoSettings) => (
      <NoctoSettingsSection
        title='Wallet top-up'
        intro='Preset amounts and the minimum top-up used by the wallet page. Online payment uses the configured payment gateway.'
        fields={[
          {
            key: 'NoctoWalletTopupPresets',
            label: 'Preset top-up amounts',
            placeholder: '10,50,100,500',
            description:
              'Comma-separated USD amounts shown on the wallet page. Decimals up to 2 places are allowed, for example 0.5.',
          },
          {
            key: 'NoctoWalletMinTopup',
            label: 'Minimum top-up amount',
            placeholder: '0.10',
            description: 'USD amount with at most 2 decimal places, for example 0.10.',
          },
        ]}
        values={{
          NoctoWalletTopupPresets: settings.NoctoWalletTopupPresets,
          NoctoWalletMinTopup: settings.NoctoWalletMinTopup,
        }}
      />
    ),
  },
  {
    id: 'brand',
    titleKey: 'Brand and announcement',
    build: (settings: NoctoSettings) => (
      <NoctoSettingsSection
        title='Brand and announcement'
        intro='Footer copyright, legal email, and an optional site-wide announcement bar.'
        fields={[
          {
            key: 'NoctoBrandCopyright',
            label: 'Footer copyright entity',
            placeholder: '© 2026 Nocto',
          },
          {
            key: 'NoctoLegalEmail',
            label: 'Legal email',
            placeholder: 'legal@noctoapi.com',
          },
          {
            key: 'NoctoAnnouncementEnabled',
            label: 'Show announcement bar',
            type: 'switch',
          },
          {
            key: 'NoctoAnnouncementText',
            label: 'Announcement text',
            type: 'textarea',
          },
          {
            key: 'NoctoAnnouncementLink',
            label: 'Announcement link',
            placeholder: 'https://',
          },
        ]}
        values={{
          NoctoBrandCopyright: settings.NoctoBrandCopyright,
          NoctoLegalEmail: settings.NoctoLegalEmail,
          NoctoAnnouncementEnabled: settings.NoctoAnnouncementEnabled,
          NoctoAnnouncementText: settings.NoctoAnnouncementText,
          NoctoAnnouncementLink: settings.NoctoAnnouncementLink,
        }}
      />
    ),
  },
  {
    id: 'access-tokens',
    titleKey: 'User access tokens',
    build: (settings: NoctoSettings) => (
      <NoctoSettingsSection
        title='User access tokens'
        intro='When this is off, users cannot see or create dashboard access tokens. Existing tokens keep working until they expire or are revoked.'
        fields={[
          {
            key: 'NoctoUserAccessTokensEnabled',
            label: 'Allow users to manage access tokens',
            type: 'switch',
          },
        ]}
        values={{
          NoctoUserAccessTokensEnabled: settings.NoctoUserAccessTokensEnabled,
        }}
      />
    ),
  },
] as const

export type NoctoSectionId = (typeof NOCTO_SECTIONS)[number]['id']

const noctoRegistry = createSectionRegistry<NoctoSectionId, NoctoSettings>({
  sections: NOCTO_SECTIONS,
  defaultSection: 'api-base-url',
  basePath: '/system-settings/nocto',
  urlStyle: 'path',
})

export const NOCTO_SECTION_IDS = noctoRegistry.sectionIds
export const NOCTO_DEFAULT_SECTION = noctoRegistry.defaultSection
export const getNoctoSectionNavItems = noctoRegistry.getSectionNavItems
export const getNoctoSectionContent = noctoRegistry.getSectionContent
export const getNoctoSectionMeta = noctoRegistry.getSectionMeta
