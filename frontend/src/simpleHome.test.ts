import {describe,it,expect} from 'vitest'
import {primaryTab,uxCopy,backDestination} from './SimpleHome'
describe('simple navigation',()=>{it('groups all secondary pages under more',()=>{for(const p of ['shared','predictions','cards','santa','advent','capsule','games','settings','cloud','admin','awards','more'])expect(primaryTab(p)).toBe('more')});it('keeps primary destinations distinct',()=>{for(const p of ['home','tree','friends'])expect(primaryTab(p)).toBe(p)});it('provides four concise tabs and two distinct actions for all languages',()=>{for(const c of Object.values(uxCopy)){expect(Object.keys(c.tabs)).toEqual(['home','tree','friends','more']);expect(c.wishAction).not.toBe(c.friendsAction)}})})

describe('back navigation',()=>{it('returns to the screen the user came from',()=>{expect(backDestination('santa',['home'])).toBe('home');expect(backDestination('santa',['more'])).toBe('more');expect(backDestination('cloud',['home','more','settings'])).toBe('settings')});it('has safe fallback for direct launches',()=>{expect(backDestination('friends',[])).toBe('home');expect(backDestination('advent',[])).toBe('more');expect(backDestination('admin',[])).toBe('cloud')})})

it('describes only available settings in every language',()=>{expect(uxCopy.ru.settingsSub).toBe('Язык, тема и аккаунт');expect(uxCopy.uz.settingsSub).toBe('Til, mavzu va hisob');expect(uxCopy.en.settingsSub).toBe('Language, theme and account')})

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {HomeGuide,MoreMenu,homeActions,homeActionCopy} from './SimpleHome'
it('renders four direct actions and four secondary activities without duplicate primary actions',()=>{
 expect(homeActions).toEqual(['tree','friends','cards','santa'])
 for(const lang of ['ru','uz','en'] as const){
  const html=renderToStaticMarkup(createElement(HomeGuide,{lang,snow:false,onNavigate:()=>{}}))
  expect(html.match(/data-action="/g)).toHaveLength(4)
  expect(html).toContain('Qorça 2027');expect(html).toContain('qorcha-hero-mascot');expect(html).toContain('qorcha-lights')
  for(const id of homeActions){expect(html).toContain('data-action="'+id+'"');expect(html).toContain(homeActionCopy[lang][id][0])}
  expect(html.match(/class="ux-feature-row"/g)).toHaveLength(4)
  const more=renderToStaticMarkup(createElement(MoreMenu,{lang,onNavigate:()=>{}}))
  expect(more.match(/ux-feature-row/g)).toHaveLength(9)
  expect(more).toContain(uxCopy[lang].settingsSub)
 }
})
