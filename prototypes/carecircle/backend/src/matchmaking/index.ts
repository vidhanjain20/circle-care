import type { CareRequest, CarerCapabilities, PersonId } from '../../../shared/domain'
export interface Candidate {
  id: PersonId
  consent: boolean
  blocked: boolean
  relationship: string
  capabilities: CarerCapabilities
}

export interface MatchmakingService {
  recommend(request: CareRequest, candidates: Candidate[]): PersonId[]
}

const skill = {chat:'Friendly phone calls',tech:'Technology assistance',company:'Accompanying someone outdoors',everyday:'Everyday non-clinical support',other:'Friendly check-ins'}

export const demoMatchmaking: MatchmakingService = {
  recommend(request, candidates) {
    return candidates.filter(({ id, consent, blocked, capabilities }) =>
      consent && !blocked && capabilities.available && !request.declined.includes(id) &&
      capabilities.activities.includes(skill[request.category]) &&
      (request.method === 'In person' ? capabilities.inPerson : capabilities.remote)
    ).sort((first, second) => {
      const priority = (candidate: Candidate) => candidate.relationship === 'Neighbour' ? 0 : 1
      return priority(first) - priority(second) || first.id.localeCompare(second.id)
    }).map(candidate => candidate.id)
  },
}
