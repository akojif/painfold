// The start page's design directions on the prototype preview (#225): the
// `direction` query picks a, b or c; the switcher writes it back to the address.
export type Direction = 'a' | 'b' | 'c'
export const DIRECTIONS: readonly Direction[] = ['a', 'b', 'c']

export function useDirection() {
  const route = useRoute()
  const router = useRouter()
  const direction = computed<Direction>(() => (DIRECTIONS.includes(route.query.direction as Direction) ? (route.query.direction as Direction) : 'a'))
  const choose = (next: Direction) => router.replace({ query: { ...route.query, direction: next } })
  return { direction, choose }
}
