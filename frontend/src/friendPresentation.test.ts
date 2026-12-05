import {describe,it,expect} from 'vitest'
import {avatarInitials,friendCardText,friendTelegramShare,resultCardDecorations} from './friendPresentation'
describe('friend presentation',()=>{
 it('handles empty, multiword and Unicode names',()=>{expect(avatarInitials('  ')).toBe('?');expect(avatarInitials('  Анна Иванова ')).toBe('АИ');expect(avatarInitials('😀')).toBe('😀');expect(avatarInitials('Ali')).toBe('A')})
 it('distinguishes invitation from zero-score result in every language',()=>{for(const lang of ['ru','uz','en'] as const){expect(friendCardText(lang,'Ali',0).headline).toContain('0/10');expect(friendCardText(lang,'Ali').headline).not.toContain('/10');expect(friendCardText(lang,'Ali',10).share).toContain('10/10')}})
 it('preserves Telegram startapp links and Unicode text',()=>{const link='https://t.me/YangiYilTestBot?startapp=friends_123';const url=new URL(friendTelegramShare(link,'Ali & ёлка'));expect(url.origin).toBe('https://t.me');expect(url.searchParams.get('url')).toBe(link);expect(url.searchParams.get('text')).toBe('Ali & ёлка')})
})

it('renders a score-based result card with a star only at ten',()=>{for(const theme of ['classic','newyear'] as const){expect(resultCardDecorations(0,theme).ornaments).toHaveLength(0);expect(resultCardDecorations(5,theme).ornaments).toHaveLength(5);expect(resultCardDecorations(9,theme).star).toBe(false);expect(resultCardDecorations(10,theme).star).toBe(true);expect(resultCardDecorations(10,theme).ornaments).toHaveLength(9)}})
