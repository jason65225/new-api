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
import { SettingsPage } from '../components/settings-page'
import {
  NOCTO_DEFAULT_SECTION,
  getNoctoSectionContent,
  getNoctoSectionMeta,
  type NoctoSettings,
} from './section-registry.tsx'

const defaultNoctoSettings: NoctoSettings = {
  Notice: '',
  SystemName: 'Nocto 灵枭',
  Logo: '',
  Footer: '',
  About: '',
  HomePageContent: '',
  ServerAddress: '',
  ApiBaseUrl: '',
  TaskPublicAddress: '',
  'general_setting.docs_link': '',
  'legal.user_agreement': '',
  'legal.privacy_policy': '',
  HeaderNavModules: '',
  SidebarModulesAdmin: '',
  NoctoContactEmail: 'noctoapi@gmail.com',
  NoctoContactTelegram: '@noctoapi',
  NoctoContactGithub: 'https://github.com/NoCtoApi',
  NoctoContactDiscord: 'https://discord.gg/er6jfuvgh',
  NoctoContactX: '@noctoapi',
  NoctoEnterpriseEmail: '',
  NoctoEnterpriseTelegram: '',
  NoctoWalletTopupPresets: '10,50,100,500',
  NoctoWalletMinTopup: '0.10',
  NoctoBrandCopyright: '',
  NoctoLegalEmail: '',
  NoctoAnnouncementEnabled: 'false',
  NoctoAnnouncementText: '',
  NoctoAnnouncementLink: '',
  NoctoUserAccessTokensEnabled: 'false',
}

export function NoctoSettingsPage() {
  return (
    <SettingsPage
      routePath='/_authenticated/system-settings/nocto/$section'
      defaultSettings={defaultNoctoSettings}
      defaultSection={NOCTO_DEFAULT_SECTION}
      getSectionContent={getNoctoSectionContent}
      getSectionMeta={getNoctoSectionMeta}
    />
  )
}
