import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import type { TransitNetworkIndex } from '../../../domain/transit'
import type { TransitNetwork, BusRoute } from '@nusgo/shared/transit/types'
import { BusIcon } from '../../../ui/icons'
import { Button } from '../../../ui/button'
import { RouteChip } from '../../../ui/route-chip'
import { ScrollArea } from '../../../ui/scroll-area'
import { SkeletonRows } from '../../../ui/skeleton'
import type { RouteStopFocusRequest } from '../route-stop-focus.ts'
import '../styles/bus-route-list.css'

interface BusRouteListProps {
  network: TransitNetwork | null
  networkIndex: TransitNetworkIndex | null
  selectedRouteId: string | null
  loading?: boolean
  onRouteSelect: (routeId: string) => void
  routeStopFocusRequest?: RouteStopFocusRequest | null
  onRouteStopFocusHandled?: (sequence: number) => void
  firstRouteCardRef?: RefObject<HTMLButtonElement | null>
  onFocusStop?: (stopId: string, focusTarget?: HTMLElement) => void
}

const ROUTE_DISPLAY_ORDER = ['A1', 'A2', 'D1', 'D2', 'R1', 'R2', 'K', 'P']
const ROUTE_DISPLAY_ORDER_INDEX = new Map(ROUTE_DISPLAY_ORDER.map((routeId, index) => [routeId, index]))

function orderRoutes(routes: readonly BusRoute[]) {
  return [...routes].sort((left, right) => (
    (ROUTE_DISPLAY_ORDER_INDEX.get(left.id) ?? ROUTE_DISPLAY_ORDER.length)
      - (ROUTE_DISPLAY_ORDER_INDEX.get(right.id) ?? ROUTE_DISPLAY_ORDER.length)
  ))
}

function setRouteScrollLeft(routeList: HTMLDivElement, scrollLeft: number) {
  const maxScrollLeft = Math.max(0, routeList.scrollWidth - routeList.clientWidth)
  routeList.scrollLeft = Math.max(0, Math.min(maxScrollLeft, scrollLeft))
}

function getRouteStops(
  networkIndex: TransitNetworkIndex,
  route: BusRoute,
): Map<string, TransitNetwork['stops'][number]> {
  const stopsById = networkIndex.stopById
  return new Map(
    route.stopIds.map((stopId) => [stopId, stopsById.get(stopId)])
      .filter((entry): entry is [string, TransitNetwork['stops'][number]] => entry[1] !== undefined),
  )
}

export function BusRouteList({
  network,
  networkIndex,
  selectedRouteId,
  loading = false,
  onRouteSelect,
  routeStopFocusRequest = null,
  onRouteStopFocusHandled,
  firstRouteCardRef,
  onFocusStop,
}: BusRouteListProps) {
  const selectedChipRef = useRef<HTMLButtonElement>(null)
  const routeListRef = useRef<HTMLDivElement>(null)
  const stopListRef = useRef<HTMLDivElement>(null)
  const [targetedStop, setTargetedStop] = useState<{
    readonly routeId: string
    readonly stopId: string
  } | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startScrollLeft: number
    moved: boolean
  } | null>(null)
  const suppressChipClickRef = useRef(false)
  const [routeScrollState, setRouteScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  })
  const routes = orderRoutes(networkIndex?.routes ?? network?.routes ?? [])

  const updateRouteScrollState = useCallback(() => {
    const routeList = routeListRef.current
    if (!routeList) return

    const maxScrollLeft = Math.max(0, routeList.scrollWidth - routeList.clientWidth)
    const nextState = {
      canScrollLeft: routeList.scrollLeft > 4,
      canScrollRight: routeList.scrollLeft < maxScrollLeft - 4,
    }
    setRouteScrollState((current) => (
      current.canScrollLeft === nextState.canScrollLeft
      && current.canScrollRight === nextState.canScrollRight
        ? current
        : nextState
    ))
  }, [])

  const ensureSelectedRouteVisible = useCallback(() => {
    const routeList = routeListRef.current
    const selectedChip = selectedChipRef.current
    if (!routeList || !selectedChip || routeList.clientWidth <= 0 || selectedChip.offsetWidth <= 0) return

    const viewportStart = routeList.scrollLeft
    const viewportEnd = viewportStart + routeList.clientWidth
    const chipStart = selectedChip.offsetLeft
    const chipEnd = chipStart + selectedChip.offsetWidth
    if (chipStart >= viewportStart && chipEnd <= viewportEnd) return

    selectedChip.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const routeList = routeListRef.current
    if (!routeList) return

    const updateRouteLayout = () => {
      updateRouteScrollState()
      ensureSelectedRouteVisible()
    }

    updateRouteLayout()
    window.addEventListener('resize', updateRouteLayout)
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateRouteLayout)
    resizeObserver?.observe(routeList)

    return () => {
      window.removeEventListener('resize', updateRouteLayout)
      resizeObserver?.disconnect()
    }
  }, [ensureSelectedRouteVisible, routes.length, updateRouteScrollState])

  useEffect(() => {
    if (selectedRouteId) ensureSelectedRouteVisible()
  }, [ensureSelectedRouteVisible, routes.length, selectedRouteId])

  const selectedRoute = selectedRouteId && networkIndex
    ? networkIndex.routeById.get(selectedRouteId)
    : undefined
  const stopsById = selectedRoute && networkIndex
    ? getRouteStops(networkIndex, selectedRoute)
    : new Map<string, TransitNetwork['stops'][number]>()

  useLayoutEffect(() => {
    const request = routeStopFocusRequest
    if (!request || !selectedRoute || request.routeId !== selectedRoute.id) return

    const scrollArea = stopListRef.current
    if (!scrollArea) return
    const stopRow = Array.from(
      scrollArea.querySelectorAll<HTMLButtonElement>('[data-route-stop-id]'),
    ).find((row) => row.dataset.routeStopId === request.stopId)
    if (!stopRow) {
      onRouteStopFocusHandled?.(request.sequence)
      return
    }

    const scrollAreaBounds = scrollArea.getBoundingClientRect()
    const stopRowBounds = stopRow.getBoundingClientRect()
    const scrollOffset = stopRowBounds.bottom > scrollAreaBounds.bottom
      ? stopRowBounds.bottom - scrollAreaBounds.bottom
      : stopRowBounds.top < scrollAreaBounds.top
        ? stopRowBounds.top - scrollAreaBounds.top
        : 0
    if (scrollOffset !== 0) scrollArea.scrollTop += scrollOffset

    stopRow.focus({ preventScroll: true })
    setTargetedStop({ routeId: request.routeId, stopId: request.stopId })
    onRouteStopFocusHandled?.(request.sequence)
  }, [onRouteStopFocusHandled, routeStopFocusRequest, selectedRoute])

  function scrollRoutes(direction: -1 | 1) {
    const routeList = routeListRef.current
    if (!routeList) return

    const distance = Math.max(120, routeList.clientWidth * 0.75)
    if (typeof routeList.scrollBy === 'function') {
      routeList.scrollBy({ left: direction * distance, behavior: 'smooth' })
      return
    }
    setRouteScrollLeft(routeList, routeList.scrollLeft + direction * distance)
    updateRouteScrollState()
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.pointerType === 'touch') return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const routeList = routeListRef.current
    if (!routeList) return

    suppressChipClickRef.current = false
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: routeList.scrollLeft,
      moved: false,
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current
    const routeList = routeListRef.current
    if (!drag || drag.pointerId !== event.pointerId || !routeList) return

    const distance = event.clientX - drag.startX
    if (!drag.moved && Math.abs(distance) < 4) return

    drag.moved = true
    routeList.setPointerCapture?.(event.pointerId)
    event.preventDefault()
    setRouteScrollLeft(routeList, drag.startScrollLeft - distance)
    updateRouteScrollState()
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current
    const routeList = routeListRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    if (drag.moved) suppressChipClickRef.current = true
    dragRef.current = null
    if (routeList?.hasPointerCapture?.(event.pointerId)) routeList.releasePointerCapture(event.pointerId)
  }

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
    event.preventDefault()
    const routeList = routeListRef.current
    if (!routeList) return

    if (typeof routeList.scrollBy === 'function') {
      routeList.scrollBy({ left: event.deltaY, behavior: 'smooth' })
      return
    }
    setRouteScrollLeft(routeList, routeList.scrollLeft + event.deltaY)
    updateRouteScrollState()
  }

  function handleRouteKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const routeList = routeListRef.current
    if (!routeList) return

    if (event.key === 'Home') setRouteScrollLeft(routeList, 0)
    if (event.key === 'End') setRouteScrollLeft(routeList, routeList.scrollWidth)
    if (event.key === 'ArrowLeft') {
      setRouteScrollLeft(routeList, routeList.scrollLeft - Math.max(120, routeList.clientWidth * 0.75))
    }
    if (event.key === 'ArrowRight') {
      setRouteScrollLeft(routeList, routeList.scrollLeft + Math.max(120, routeList.clientWidth * 0.75))
    }
    updateRouteScrollState()
  }

  function handleRouteClick(routeId: string) {
    if (suppressChipClickRef.current) {
      suppressChipClickRef.current = false
      return
    }
    setTargetedStop(null)
    onRouteSelect(routeId)
  }

  return (
    <section className="explore-bus-route-list" aria-label="Bus route selection">
      <h3 className="visually-hidden">Choose a bus route</h3>
      {routes.length > 0 && (
        <div
          className="route-chip-scroller"
          data-can-scroll-left={routeScrollState.canScrollLeft ? 'true' : undefined}
          data-can-scroll-right={routeScrollState.canScrollRight ? 'true' : undefined}
        >
          <ScrollArea
            ref={routeListRef}
            axis="horizontal"
            className="recipe-chip-row route-chip-list"
            role="group"
            aria-label="Bus routes"
            tabIndex={0}
            onScroll={updateRouteScrollState}
            onWheel={handleWheel}
            onKeyDown={handleRouteKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
          >
            {routes.map((route, index) => (
              <RouteChip
                key={route.id}
                buttonRef={(element) => {
                  if (index === 0 && firstRouteCardRef) firstRouteCardRef.current = element
                  if (selectedRouteId === route.id) selectedChipRef.current = element
                }}
                routeId={route.id}
                routeColor={route.color}
                focusId={`bus-route-${route.id}`}
                ariaLabel={`Route ${route.id}`}
                active={selectedRouteId === route.id}
                pressed={selectedRouteId === route.id}
                onClick={() => handleRouteClick(route.id)}
              />
            ))}
          </ScrollArea>
          <Button
            className="route-scroll-arrow route-scroll-arrow-left"
            type="button"
            ariaLabel="Scroll bus routes left"
            hidden={!routeScrollState.canScrollLeft}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            onClick={() => scrollRoutes(-1)}
          >
            <span aria-hidden="true">‹</span>
          </Button>
          <Button
            className="route-scroll-arrow route-scroll-arrow-right"
            type="button"
            ariaLabel="Scroll bus routes right"
            hidden={!routeScrollState.canScrollRight}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            onClick={() => scrollRoutes(1)}
          >
            <span aria-hidden="true">›</span>
          </Button>
        </div>
      )}
      {selectedRoute ? (
        <div className="recipe-card navigation-panel-content explore-bus-route-list-timeline" style={{ '--route-color': selectedRoute.color } as CSSProperties}>
          <p className="recipe-status-row explore-bus-route-list-timeline-count">{selectedRoute.stopIds.length} stops</p>
          <ScrollArea ref={stopListRef} className="navigation-panel-scroll-content explore-bus-route-list-scroll">
            <ol className="explore-bus-route-list-stop-list" aria-label={`Route ${selectedRoute.id} ordered stops`}>
              {selectedRoute.stopIds.map((stopId, index) => {
                const stop = stopsById.get(stopId)
                const isTargetedStop = targetedStop?.routeId === selectedRoute.id
                  && targetedStop.stopId === stopId
                return (
                  <li key={`${stopId}-${index}`}>
                    <Button
                      type="button"
                      className="recipe-list-row recipe-list-row--grouped explore-bus-route-list-stop"
                      data-route-stop-id={stopId}
                      data-route-stop-targeted={isTargetedStop ? 'true' : undefined}
                      ariaLabel={
                        (stop?.longName ?? stopId)
                        + ', bus stop, code ' + stopId
                        + (isTargetedStop ? '. Selected from Stops.' : '.')
                        + ' Focus on map'
                      }
                      onClick={(event) => {
                        setTargetedStop(null)
                        onFocusStop?.(stopId, event.currentTarget)
                      }}
                    >
                      <span className="explore-bus-route-list-node" aria-hidden="true" />
                      <span className="explore-bus-route-list-stop-text">
                        <span className="explore-bus-route-list-stop-name">
                          <BusIcon className="location-identity-icon location-identity-icon--stop" />
                          <strong>{stop?.shortName || stop?.longName || stopId}</strong>
                        </span>
                        <small>{stopId}</small>
                      </span>
                      <span className="explore-bus-route-list-chevron" aria-hidden="true">›</span>
                    </Button>
                  </li>
                )
              })}
            </ol>
          </ScrollArea>
        </div>
      ) : loading && !network ? (
        <>
          <SkeletonRows variant="route" count={4} />
          <p className="visually-hidden" role="status" aria-live="polite">
            Loading bus routes…
          </p>
        </>
      ) : (
        <p className="recipe-status-row explore-bus-route-list-selection-status" role="status" aria-live="polite">
          {!network || routes.length === 0
            ? 'Bus route data is unavailable.'
            // Explore now opens here, so having routes but no chosen one is the normal first view.
            : 'Choose a bus route to see its stops.'}
        </p>
      )}
      <p className="visually-hidden" role="status" aria-live="polite">
        {selectedRoute ? `Route ${selectedRoute.id} selected. ${selectedRoute.stopIds.length} stops in route order.` : ''}
      </p>
    </section>
  )
}
