import {expect, test, type Page} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function enterSetup(page:Page) {
  await page.request.post('/api/reset',{headers:{'X-Demo-User':'gerald'}})
  await page.goto('/')
  await page.getByRole('link',{name:/Make CareCircle comfortable for you/}).click()
  await page.getByRole('button',{name:'Save profile and continue'}).click()
  await expect(page.getByRole('heading',{name:'Let’s make the app comfortable for you'})).toBeFocused()
}
const combine = async (page:Page) => {
  for (const label of [/difficult to tap/,/difficult to see/,/difficult to hear/,/find typing difficult/]) {
    await page.getByRole('checkbox',{name:label}).check()
  }
}
const axe = (page:Page) => new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()

test('onboarding combines needs, previews an override, speaks on request and persists through refresh',async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(speechSynthesis,'speak',{value:(utterance:SpeechSynthesisUtterance) => {
      document.documentElement.dataset.testSpoken = utterance.text
    }})
  })
  await page.setViewportSize({width:1440,height:1000})
  await enterSetup(page)
  await page.getByRole('checkbox',{name:/difficult to tap/}).focus()
  await page.keyboard.press('Space')
  await expect(page.getByRole('checkbox',{name:/difficult to tap/})).toBeChecked()
  await combine(page)
  await page.locator('main').focus()
  await page.screenshot({path:'test-results/screenshots/accessibility-choices.png',fullPage:true})
  expect((await axe(page)).violations).toEqual([])
  await page.getByRole('button',{name:'Continue'}).click()
  await expect(page.getByRole('heading',{name:'Your app, your way'})).toBeFocused()
  await expect(page.getByRole('region',{name:'Live appearance preview'})).toHaveAttribute('data-buttons','large')
  await expect(page.getByLabel('Text size')).toHaveValue('extra')
  await page.getByLabel('Text size').selectOption('large')
  await page.getByRole('button',{name:'Try the help button'}).click()
  await expect(page.getByText(/You tried the button/)).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-test-spoken',/.+/)
  await page.getByRole('button',{name:'Listen to a sample instruction'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-test-spoken',/Hello, Gerald/)
  await page.getByRole('button',{name:'Stop reading'}).click()
  await page.screenshot({path:'test-results/screenshots/accessibility-preview.png',fullPage:true})
  expect((await axe(page)).violations).toEqual([])
  await page.getByRole('button',{name:'Use these settings'}).click()
  await expect(page.getByRole('heading',{name:'Hello, Gerald!'})).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-buttons','large')
  await expect(page.locator('html')).toHaveAttribute('data-text','large')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-contrast','true')
  await page.getByRole('link',{name:'Settings',exact:true}).filter({visible:true}).click()
  await page.getByLabel('Space between controls').selectOption('standard')
  await page.getByRole('button',{name:'Cancel',exact:true}).click()
  await expect(page.getByLabel('Space between controls')).toHaveValue('roomy')
  await page.getByRole('link',{name:'Review accessibility choices'}).click()
  await expect(page.getByRole('checkbox',{name:/difficult to tap/})).toBeChecked()
})

test('standard choice excludes specific needs, while skip preserves the original settings',async ({page}) => {
  await enterSetup(page)
  await page.getByRole('checkbox',{name:/difficult to tap/}).check()
  await page.getByRole('checkbox',{name:/comfortable with the standard/}).check()
  await expect(page.getByRole('checkbox',{name:/difficult to tap/})).not.toBeChecked()
  await page.getByRole('button',{name:'Skip for now'}).click()
  await expect(page.getByRole('heading',{name:'Hello, Gerald!'})).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-text','large')
  await page.goto('/accessibility')
  await page.getByRole('checkbox',{name:/comfortable with the standard/}).check()
  await page.getByRole('button',{name:'Continue'}).click()
  await page.getByRole('button',{name:'Keep the standard layout'}).click()
  await expect(page.getByRole('heading',{name:'Hello, Gerald!'})).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-text','standard')
})

test('all demo profiles switch immediately and preserve requests, messages and saved settings',async ({page}) => {
  await page.request.post('/api/reset',{headers:{'X-Demo-User':'gerald'}})
  await page.goto('/')
  await page.locator('.role-picker summary').click()
  await page.getByRole('link',{name:'Demo accessibility profiles'}).click()
  for (const profile of ['Standard elderly','Hand tremor','Reduced vision','Hearing difficulty','Simplified interface','Voice-first','Combined needs']) {
    const option = page.getByRole('button',{name:new RegExp('^'+profile)})
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed','true')
  }
  await page.getByRole('link',{name:'See Gerald’s home'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-buttons','large')
  await expect(page.locator('html')).toHaveAttribute('data-text','extra')
  for (const width of [320,390,768,1440]) {
    await page.setViewportSize({width,height:900})
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'test-results/screenshots/accessibility-combined-mobile.png',fullPage:true})
  await page.setViewportSize({width:320,height:850})
  await page.evaluate(() => document.documentElement.style.fontSize = '200%')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:/^Messages/}).click()
  await expect(page.getByText('Hi Gerald, it’s Nikki.',{exact:false})).toBeVisible()
  await expect(page.locator('.voice-first').getByRole('button',{name:'Record a voice message'})).toBeVisible()
  await page.getByRole('button',{name:'Thank you!',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Message to Nikki'})).toHaveValue('Thank you!')
  await page.getByRole('button',{name:'Use saved settings',exact:true}).click()
  await expect(page.locator('html')).toHaveAttribute('data-buttons','standard')
  const state = await (await page.request.get('/api/state',{headers:{'X-Demo-User':'gerald'}})).json()
  expect(state.requests).toHaveLength(1)
  expect(state.conversation.messages).toHaveLength(1)
  expect(state.accessibility.status).toBe('pending')
})
