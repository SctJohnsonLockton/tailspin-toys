import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Database } from './db';
import { games, categories, publishers } from '../../db/schema';
import type { Game } from '../types/game';

export interface GameFilterOption {
    id: number;
    name: string;
}

export interface GameFilters {
    categoryIds?: number[];
    publisherId?: number | null;
}

const gameSelection = {
    id: games.id,
    title: games.title,
    description: games.description,
    starRating: games.starRating,
    categoryId: categories.id,
    categoryName: categories.name,
    publisherId: publishers.id,
    publisherName: publishers.name,
};

type GameSelectionRow = {
    id: number;
    title: string;
    description: string;
    starRating: number | null;
    categoryId: number | null;
    categoryName: string | null;
    publisherId: number | null;
    publisherName: string | null;
};

function mapGame(row: GameSelectionRow): Game {
    return {
        id: row.id,
        title: row.title,
        description: row.description,
        starRating: row.starRating,
        category:
            row.categoryId !== null && row.categoryName !== null
                ? { id: row.categoryId, name: row.categoryName }
                : null,
        publisher:
            row.publisherId !== null && row.publisherName !== null
                ? { id: row.publisherId, name: row.publisherName }
                : null,
    };
}

function baseGamesQuery(db: Database) {
    return db
        .select(gameSelection)
        .from(games)
        .leftJoin(categories, eq(games.categoryId, categories.id))
        .leftJoin(publishers, eq(games.publisherId, publishers.id));
}

/** All games ordered by title. */
export async function getAllGames(db: Database): Promise<Game[]> {
    const rows = await baseGamesQuery(db).orderBy(asc(games.title));
    return rows.map(mapGame);
}

/** Games filtered by one or more categories and an optional publisher, ordered by title. */
export async function getGamesByFilters(db: Database, filters: GameFilters): Promise<Game[]> {
    const categoryIds = [...new Set((filters.categoryIds ?? []).filter((id) => Number.isInteger(id)))];
    const rawPublisherId = filters.publisherId;
    const publisherId =
        typeof rawPublisherId === 'number' && Number.isInteger(rawPublisherId)
            ? rawPublisherId
            : null;
    const query = baseGamesQuery(db);

    if (categoryIds.length > 0 && publisherId !== null) {
        const rows = await query
            .where(and(inArray(games.categoryId, categoryIds), eq(games.publisherId, publisherId)))
            .orderBy(asc(games.title));
        return rows.map(mapGame);
    }

    if (categoryIds.length > 0) {
        const rows = await query.where(inArray(games.categoryId, categoryIds)).orderBy(asc(games.title));
        return rows.map(mapGame);
    }

    if (publisherId !== null) {
        const rows = await query.where(eq(games.publisherId, publisherId)).orderBy(asc(games.title));
        return rows.map(mapGame);
    }

    return getAllGames(db);
}

/** Distinct game categories, ordered by name, for filtering controls. */
export async function getGameFilterCategories(db: Database): Promise<GameFilterOption[]> {
    return db
        .selectDistinct({
            id: categories.id,
            name: categories.name,
        })
        .from(games)
        .innerJoin(categories, eq(games.categoryId, categories.id))
        .orderBy(asc(categories.name));
}

/** Distinct game publishers, ordered by name, for filtering controls. */
export async function getGameFilterPublishers(db: Database): Promise<GameFilterOption[]> {
    return db
        .selectDistinct({
            id: publishers.id,
            name: publishers.name,
        })
        .from(games)
        .innerJoin(publishers, eq(games.publisherId, publishers.id))
        .orderBy(asc(publishers.name));
}

/** All game ids ordered by title. */
export async function getAllGameIds(db: Database): Promise<number[]> {
    const rows = await db.select({ id: games.id }).from(games).orderBy(asc(games.title));
    return rows.map((row) => row.id);
}

/** A single game by id, or null when it does not exist. */
export async function getGameById(db: Database, id: number): Promise<Game | null> {
    const rows = await baseGamesQuery(db).where(eq(games.id, id)).limit(1);
    return rows.length > 0 ? mapGame(rows[0]) : null;
}
