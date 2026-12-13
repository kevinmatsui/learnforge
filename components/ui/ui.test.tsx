// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { Inbox, Plus } from 'lucide-react'
import { afterEach, describe, expect, it } from 'vitest'

import { Badge, Chip } from './badge'
import { Button } from './button'
import { Card, CardContent, CardTitle } from './card'
import { EmptyState } from './empty-state'
import { IconButton } from './icon-button'
import { Skeleton, SkeletonText } from './skeleton'

afterEach(cleanup)

describe('Button', () => {
  it('defaults to type=button and supports asChild', () => {
    render(
      <>
        <Button>Save</Button>
        <Button asChild>
          <a href="/x">Go</a>
        </Button>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('button')
    const link = screen.getByRole('link', { name: 'Go' })
    expect(link.getAttribute('href')).toBe('/x')
    expect(link.getAttribute('type')).toBeNull()
  })

  it('IconButton requires and exposes a label', () => {
    render(<IconButton label="Add note" icon={<Plus aria-hidden />} />)
    const btn = screen.getByRole('button', { name: 'Add note' })
    expect(btn.getAttribute('title')).toBe('Add note')
  })
})

describe('Badge / Chip / Card', () => {
  it('renders', () => {
    render(
      <>
        <Badge variant="success">Done</Badge>
        <Chip selected>Beginner</Chip>
        <Chip>Advanced</Chip>
        <Card>
          <CardContent>
            <CardTitle>Title</CardTitle>
          </CardContent>
        </Card>
      </>,
    )
    expect(screen.getByText('Done')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Beginner' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Advanced' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('heading', { name: 'Title' })).toBeTruthy()
  })
})

describe('Skeleton', () => {
  it('is hidden from assistive tech', () => {
    const { container } = render(
      <>
        <Skeleton className="h-4" />
        <SkeletonText lines={3} />
      </>,
    )
    const hidden = container.querySelectorAll('[aria-hidden="true"]')
    expect(hidden.length).toBeGreaterThanOrEqual(2)
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBe(4)
  })
})

describe('EmptyState', () => {
  it('shows a title, description and a way forward', () => {
    render(
      <EmptyState
        icon={Inbox}
        title="Nothing to review"
        description="You're all caught up."
        action={<Button>Browse topics</Button>}
        headingLevel={2}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Nothing to review' })).toBeTruthy()
    expect(screen.getByText("You're all caught up.")).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Browse topics' })).toBeTruthy()
  })
})
