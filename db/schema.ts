import { date, integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const colorHysteresisResults = pgTable('color_hysteresis_results', {
  id: serial('id').primaryKey(),
  forwardSwitch: integer('forward_switch').notNull(),
  backwardSwitch: integer('backward_switch').notNull(),
  directionFirst: text('direction_first').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const colorHysteresisPollVotes = pgTable('color_hysteresis_poll_votes', {
  id: serial('id').primaryKey(),
  theory: text('theory').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

// One row per saved document of /personal/2027-resolutions ("days/2027-01-31", "settings/goals", ...)
export const resolutionDocs = pgTable('resolution_docs', {
  path: text('path').primaryKey(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
})

// Tasks on /personal/to-do. Dates are calendar days in the owner's own time zone.
export const todoTasks = pgTable('todo_tasks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  due: date('due').notNull(),
  done: date('done'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})
