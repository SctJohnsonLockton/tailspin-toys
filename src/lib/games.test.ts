import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDatabase } from '../../db/test-helpers';
import { categories, publishers, games } from '../../db/schema';
import type { Database } from './db';
import {
    getAllGames,
    getAllGameIds,
    getGameFilterCategories,
    getGameFilterPublishers,
    getGameById,
    getGamesByFilters,
} from './games';

interface SeededFixtures {
    strategyCategoryId: number;
    puzzleCategoryId: number;
    pubOneId: number;
    pubTwoId: number;
}

async function seedGames(db: Database): Promise<SeededFixtures> {
    const [strategyCategory] = await db
        .insert(categories)
        .values({ name: 'Strategy', description: 'cat' })
        .returning({ id: categories.id });
    const [puzzleCategory] = await db
        .insert(categories)
        .values({ name: 'Puzzle', description: 'cat' })
        .returning({ id: categories.id });
    const [pubOne] = await db
        .insert(publishers)
        .values({ name: 'Pub One', description: 'pub' })
        .returning({ id: publishers.id });
    const [pubTwo] = await db
        .insert(publishers)
        .values({ name: 'Pub Two', description: 'pub' })
        .returning({ id: publishers.id });

    await db.insert(games).values([
        {
            title: 'Zen Puzzle',
            description: 'Description 1',
            starRating: 4.2,
            categoryId: puzzleCategory.id,
            publisherId: pubOne.id,
        },
        {
            title: 'Alpha Tactics',
            description: 'Description 2',
            starRating: 4.1,
            categoryId: strategyCategory.id,
            publisherId: pubOne.id,
        },
        {
            title: 'Code Grid',
            description: 'Description 3',
            starRating: 4.5,
            categoryId: puzzleCategory.id,
            publisherId: pubTwo.id,
        },
        {
            title: 'Byte Siege',
            description: 'Description 4',
            starRating: 3.9,
            categoryId: strategyCategory.id,
            publisherId: pubTwo.id,
        },
    ]);

    return {
        strategyCategoryId: strategyCategory.id,
        puzzleCategoryId: puzzleCategory.id,
        pubOneId: pubOne.id,
        pubTwoId: pubTwo.id,
    };
}

describe('games data-access helpers', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createTestDatabase();
    });

    it('returns all games ordered by title', async () => {
        await seedGames(db);
        const all = await getAllGames(db);
        expect(all.map((g) => g.title)).toEqual(['Alpha Tactics', 'Byte Siege', 'Code Grid', 'Zen Puzzle']);
        expect(all[0].category).toEqual({ id: expect.any(Number), name: 'Strategy' });
        expect(all[0].publisher).toEqual({ id: expect.any(Number), name: 'Pub One' });
    });

    it('returns all game ids ordered by title', async () => {
        await seedGames(db);
        const ids = await getAllGameIds(db);
        const all = await getAllGames(db);
        expect(ids).toEqual(all.map((g) => g.id));
    });

    it('fetches a single game by id', async () => {
        await seedGames(db);
        const ids = await getAllGameIds(db);
        const game = await getGameById(db, ids[0]);
        expect(game?.title).toBe('Alpha Tactics');
    });

    it('returns null for a non-existent game', async () => {
        await seedGames(db);
        expect(await getGameById(db, 99999)).toBeNull();
    });

    it('filters games by one or more categories', async () => {
        const fixtures = await seedGames(db);

        const strategyOnly = await getGamesByFilters(db, {
            categoryIds: [fixtures.strategyCategoryId],
        });
        expect(strategyOnly.map((game) => game.title)).toEqual(['Alpha Tactics', 'Byte Siege']);

        const bothCategories = await getGamesByFilters(db, {
            categoryIds: [fixtures.puzzleCategoryId, fixtures.strategyCategoryId],
        });
        expect(bothCategories.map((game) => game.title)).toEqual([
            'Alpha Tactics',
            'Byte Siege',
            'Code Grid',
            'Zen Puzzle',
        ]);
    });

    it('filters games by publisher', async () => {
        const fixtures = await seedGames(db);

        const pubOneGames = await getGamesByFilters(db, {
            publisherId: fixtures.pubOneId,
        });
        expect(pubOneGames.map((game) => game.title)).toEqual(['Alpha Tactics', 'Zen Puzzle']);
    });

    it('treats invalid publisher values as no publisher filter', async () => {
        await seedGames(db);

        const allGames = await getAllGames(db);
        const filtered = await getGamesByFilters(db, {
            publisherId: Number.NaN,
        });

        expect(filtered.map((game) => game.id)).toEqual(allGames.map((game) => game.id));
    });

    it('combines category and publisher filters', async () => {
        const fixtures = await seedGames(db);

        const filtered = await getGamesByFilters(db, {
            categoryIds: [fixtures.puzzleCategoryId],
            publisherId: fixtures.pubTwoId,
        });
        expect(filtered.map((game) => game.title)).toEqual(['Code Grid']);
    });

    it('returns an empty list for non-matching filters', async () => {
        const fixtures = await seedGames(db);

        const filtered = await getGamesByFilters(db, {
            categoryIds: [fixtures.strategyCategoryId],
            publisherId: fixtures.pubOneId + fixtures.pubTwoId + 1000,
        });
        expect(filtered).toEqual([]);
    });

    it('returns deterministic filter option lists', async () => {
        await seedGames(db);

        const categoryOptions = await getGameFilterCategories(db);
        const publisherOptions = await getGameFilterPublishers(db);

        expect(categoryOptions.map((option) => option.name)).toEqual(['Puzzle', 'Strategy']);
        expect(publisherOptions.map((option) => option.name)).toEqual(['Pub One', 'Pub Two']);
    });
});
