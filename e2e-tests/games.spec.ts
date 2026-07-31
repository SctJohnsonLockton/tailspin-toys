import { test, expect, type Response } from '@playwright/test';

test.describe('Game Listing and Navigation', () => {
  test('should filter games by category and publisher and support clearing filters', async ({ page }) => {
    await test.step('Navigate to homepage and ensure filter controls are visible', async () => {
      await page.goto('/');
      await expect(page.getByTestId('games-filter-form')).toBeVisible();
      await expect(page.getByTestId('publisher-filter')).toBeVisible();
      await expect(page.getByTestId('games-grid')).toBeVisible();
    });

    let categoryId = '';
    let publisherId = '';

    await test.step('Capture an existing category and publisher from the first game card', async () => {
      const firstCard = page.getByTestId('game-card').first();
      await expect(firstCard).toBeVisible();

      const firstCategoryId = await firstCard.getAttribute('data-game-category-id');
      const firstPublisherId = await firstCard.getAttribute('data-game-publisher-id');

      expect(firstCategoryId).toBeTruthy();
      expect(firstPublisherId).toBeTruthy();

      categoryId = firstCategoryId ?? '';
      publisherId = firstPublisherId ?? '';
    });

    await test.step('Filter by category and verify URL + visible cards', async () => {
      await page.getByTestId(`category-filter-${categoryId}`).check();

      await expect.poll(() => {
        const url = new URL(page.url());
        return url.searchParams.get('categories');
      }).toBe(categoryId);

      const visibleCategoryIds = await page
        .locator('[data-testid="game-card"]:visible')
        .evaluateAll((cards) =>
          cards.map((card) => (card as HTMLElement).dataset.gameCategoryId ?? ''),
        );
      expect(visibleCategoryIds.length).toBeGreaterThan(0);
      expect(visibleCategoryIds.every((id) => id === categoryId)).toBeTruthy();
    });

    await test.step('Add publisher filter and verify combined filtering', async () => {
      await page.getByTestId('publisher-filter').selectOption(publisherId);

      await expect.poll(() => {
        const url = new URL(page.url());
        return url.searchParams.get('publisher');
      }).toBe(publisherId);

      const visibleCardData = await page
        .locator('[data-testid="game-card"]:visible')
        .evaluateAll((cards) =>
          cards.map((card) => ({
            category: (card as HTMLElement).dataset.gameCategoryId ?? '',
            publisher: (card as HTMLElement).dataset.gamePublisherId ?? '',
          })),
        );

      expect(visibleCardData.length).toBeGreaterThan(0);
      expect(visibleCardData.every((card) => card.category === categoryId)).toBeTruthy();
      expect(visibleCardData.every((card) => card.publisher === publisherId)).toBeTruthy();
    });

    await test.step('Clear filters and verify URL params are removed', async () => {
      await page.getByTestId('clear-filters-button').click();

      await expect
        .poll(() => {
          const url = new URL(page.url());
          return `${url.searchParams.get('categories') ?? ''}|${url.searchParams.get('publisher') ?? ''}`;
        })
        .toBe('|');

      await expect(page.getByTestId('games-filter-results')).toContainText('Showing');
    });
  });

  test('should restore filters from query params on initial page load', async ({ page }) => {
    await page.goto('/');

    const firstCard = page.getByTestId('game-card').first();
    await expect(firstCard).toBeVisible();

    const categoryId = await firstCard.getAttribute('data-game-category-id');
    const publisherId = await firstCard.getAttribute('data-game-publisher-id');
    expect(categoryId).toBeTruthy();
    expect(publisherId).toBeTruthy();

    await page.goto(`/?categories=${categoryId}&publisher=${publisherId}`);
    await expect(page.getByTestId(`category-filter-${categoryId}`)).toBeChecked();
    await expect(page.getByTestId('publisher-filter')).toHaveValue(publisherId ?? '');

    const visibleCardData = await page
      .locator('[data-testid="game-card"]:visible')
      .evaluateAll((cards) =>
        cards.map((card) => ({
          category: (card as HTMLElement).dataset.gameCategoryId ?? '',
          publisher: (card as HTMLElement).dataset.gamePublisherId ?? '',
        })),
      );

    expect(visibleCardData.length).toBeGreaterThan(0);
    expect(visibleCardData.every((card) => card.category === categoryId)).toBeTruthy();
    expect(visibleCardData.every((card) => card.publisher === publisherId)).toBeTruthy();
  });

  test('should display games with titles on index page', async ({ page }) => {
    await test.step('Navigate to homepage', async () => {
      await page.goto('/');
    });

    await test.step('Verify games grid is visible', async () => {
      const gamesGrid = page.getByTestId('games-grid');
      await expect(gamesGrid).toBeVisible();
    });

    await test.step('Verify game cards are displayed', async () => {
      const gameCards = page.getByTestId('game-card');
      await expect(gameCards.first()).toBeVisible();
      expect(await gameCards.count()).toBeGreaterThan(0);
    });

    await test.step('Verify game cards have titles with content', async () => {
      const gameCards = page.getByTestId('game-card');
      await expect(gameCards.first().getByTestId('game-title')).toBeVisible();
      await expect(gameCards.first().getByTestId('game-title')).not.toBeEmpty();
    });
  });

  test('should navigate to correct game details page when clicking on a game', async ({ page }) => {
    let gameId: string | null;
    let gameTitle: string | null;

    await test.step('Navigate to homepage and wait for games to load', async () => {
      await page.goto('/');
      const gamesGrid = page.getByTestId('games-grid');
      await expect(gamesGrid).toBeVisible();
    });

    await test.step('Get first game information and click it', async () => {
      const firstGameCard = page.getByTestId('game-card').first();
      gameId = await firstGameCard.getAttribute('data-game-id');
      gameTitle = await firstGameCard.getAttribute('data-game-title');
      await firstGameCard.click();
    });

    await test.step('Verify navigation to game details page', async () => {
      await expect(page).toHaveURL(`/game/${gameId}`);
      await expect(page.getByTestId('game-details')).toBeVisible();
    });

    await test.step('Verify game title matches clicked game', async () => {
      if (gameTitle) {
        await expect(page.getByTestId('game-details-title')).toHaveText(gameTitle);
      }
    });
  });

  test('should display game details with all required information', async ({ page }) => {
    await test.step('Navigate to specific game details page', async () => {
      await page.goto('/game/1');
      await expect(page.getByTestId('game-details')).toBeVisible();
    });

    await test.step('Verify game title is displayed', async () => {
      const gameTitle = page.getByTestId('game-details-title');
      await expect(gameTitle).toBeVisible();
      await expect(gameTitle).not.toBeEmpty();
    });

    await test.step('Verify game description is displayed', async () => {
      const gameDescription = page.getByTestId('game-details-description');
      await expect(gameDescription).toBeVisible();
      await expect(gameDescription).not.toBeEmpty();
    });

    await test.step('Verify publisher or category information is present', async () => {
      const publisherExists = await page.getByTestId('game-details-publisher').isVisible();
      const categoryExists = await page.getByTestId('game-details-category').isVisible();
      expect(publisherExists || categoryExists).toBeTruthy();

      if (publisherExists) {
        await expect(page.getByTestId('game-details-publisher')).not.toBeEmpty();
      }

      if (categoryExists) {
        await expect(page.getByTestId('game-details-category')).not.toBeEmpty();
      }
    });
  });

  test('should display a button to back the game', async ({ page }) => {
    await test.step('Navigate to game details page', async () => {
      await page.goto('/game/1');
      await expect(page.getByTestId('game-details')).toBeVisible();
    });

    await test.step('Verify back game button is visible and enabled', async () => {
      const backButton = page.getByTestId('back-game-button');
      await expect(backButton).toBeVisible();
      await expect(backButton).toContainText('Support This Game');
      await expect(backButton).toBeEnabled();
    });
  });

  test('should be able to navigate back to home from game details', async ({ page }) => {
    await test.step('Navigate to game details page', async () => {
      await page.goto('/game/1');
      await expect(page.getByTestId('game-details')).toBeVisible();
    });

    await test.step('Click back to all games link', async () => {
      const backLink = page.getByRole('link', { name: /back to all games/i });
      await expect(backLink).toBeVisible();
      await backLink.click();
    });

    await test.step('Verify navigation back to homepage', async () => {
      await expect(page).toHaveURL('/');
      await expect(page.getByTestId('games-grid')).toBeVisible();
    });
  });

  test('should return a 404 page for a non-existent game', async ({ page }) => {
    let response: Response | null;

    await test.step('Navigate to non-existent game', async () => {
      response = await page.goto('/game/99999');
    });

    await test.step('Verify a branded 404 page is served', async () => {
      expect(response?.status()).toBe(404);
      await expect(page).toHaveTitle(/Page Not Found - Tailspin Toys/);
      await expect(page.getByTestId('not-found')).toBeVisible();
      await expect(page.getByTestId('not-found-heading')).not.toBeEmpty();
      await expect(page.getByTestId('not-found-home-link')).toBeVisible();
    });
  });
});
