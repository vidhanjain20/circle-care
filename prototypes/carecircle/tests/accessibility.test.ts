import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {defaultAccessibility, isValidNeeds, legacyAccessibilityProfile, recommendAccessibility, resolveAccessibilityPreferences} from '../shared/accessibility'

test('recommendations combine functional needs within bounded settings',() => {
  const recommendations = recommendAccessibility(['motor','vision','hearing','typing','simple','guidance'])
  assert.deepEqual(recommendations,{
    ...defaultAccessibility,text:'extra',buttons:'large',spacing:'roomy',contrast:true,
    prominentReadAloud:true,showTranscripts:true,vibration:true,voiceFirst:true,simple:true,guided:true,
  })
  assert.deepEqual(recommendAccessibility(['vision','motor']),recommendAccessibility(['motor','vision']))
  assert.deepEqual(recommendAccessibility(['standard']),defaultAccessibility)
  assert.equal(isValidNeeds(['standard','motor']),false)
  assert.equal(isValidNeeds(['motor','motor']),false)
  assert.equal(isValidNeeds(['motor','vision']),true)
})

test('confirmed choices take priority and explicit overrides including false take highest priority',() => {
  const result = resolveAccessibilityPreferences(['vision','motor'],{text:'large',buttons:'standard'},{contrast:false,text:'standard'})
  assert.equal(result.text,'standard')
  assert.equal(result.buttons,'standard')
  assert.equal(result.spacing,'roomy')
  assert.equal(result.contrast,false)
})

test('legacy manual choices survive without treating the seeded display size as a manual choice',() => {
  assert.deepEqual(legacyAccessibilityProfile('gerald',{text:'large',contrast:true,readAloud:false}).overrides,{contrast:true,readAloud:false})
  assert.deepEqual(legacyAccessibilityProfile('nikki',{text:'extra',motion:true}).overrides,{text:'extra',motion:true})
})
