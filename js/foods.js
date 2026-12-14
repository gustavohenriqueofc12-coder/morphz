// Base nutricional local: valores aproximados por 100 g, com base na Tabela TACO (UNICAMP).
// Colunas: nome, kcal, proteína, carboidrato, gordura, fibra (g/100 g), porção caseira opcional.
export const FOODS = [
  ['Arroz branco cozido', 128, 2.5, 28.1, 0.2, 1.6, ['colher de servir', 45]],
  ['Arroz integral cozido', 124, 2.6, 25.8, 1.0, 2.7, ['colher de servir', 45]],
  ['Feijão carioca cozido', 76, 4.8, 13.6, 0.5, 8.5, ['concha', 86]],
  ['Feijão preto cozido', 77, 4.5, 14.0, 0.5, 8.4, ['concha', 86]],
  ['Peito de frango grelhado', 159, 32.0, 0, 2.5, 0, ['filé', 120]],
  ['Coxa de frango assada', 215, 28.5, 0, 11.0, 0, ['unidade', 90]],
  ['Patinho moído refogado', 219, 35.9, 0, 7.3, 0, null],
  ['Alcatra grelhada', 241, 31.9, 0, 11.6, 0, ['bife', 100]],
  ['Contrafilé grelhado', 278, 32.4, 0, 15.5, 0, ['bife', 120]],
  ['Carne de porco (lombo) assada', 210, 35.7, 0, 6.4, 0, null],
  ['Tilápia grelhada', 128, 26.0, 0, 2.7, 0, ['filé', 120]],
  ['Salmão grelhado', 229, 23.9, 0, 14.0, 0, ['posta', 130]],
  ['Atum em conserva (água)', 116, 26.0, 0, 1.0, 0, ['lata drenada', 120]],
  ['Ovo de galinha cozido', 146, 13.3, 0.6, 9.5, 0, ['unidade', 50]],
  ['Clara de ovo cozida', 59, 13.4, 0, 0.1, 0, ['unidade', 33]],
  ['Leite integral', 61, 3.2, 4.7, 3.3, 0, ['copo 200 ml', 200]],
  ['Leite desnatado', 35, 3.4, 5.0, 0.1, 0, ['copo 200 ml', 200]],
  ['Iogurte natural integral', 51, 4.1, 1.9, 3.0, 0, ['pote', 170]],
  ['Iogurte grego natural', 97, 9.0, 4.0, 5.0, 0, ['pote', 100]],
  ['Queijo minas frescal', 264, 17.4, 3.2, 20.2, 0, ['fatia', 30]],
  ['Queijo muçarela', 330, 22.6, 3.0, 25.2, 0, ['fatia', 20]],
  ['Requeijão cremoso', 257, 9.6, 2.4, 23.4, 0, ['colher de sopa', 30]],
  ['Whey protein (concentrado)', 400, 80.0, 8.0, 6.0, 0, ['scoop', 30]],
  ['Pão francês', 300, 8.0, 58.6, 3.1, 2.3, ['unidade', 50]],
  ['Pão de forma integral', 253, 9.4, 49.9, 3.7, 6.9, ['fatia', 25]],
  ['Tapioca (goma hidratada)', 240, 0, 60, 0, 0, ['tapioca média', 60]],
  ['Cuscuz de milho cozido', 113, 2.2, 25.3, 0.7, 2.1, ['porção', 150]],
  ['Aveia em flocos', 394, 13.9, 66.6, 8.5, 9.1, ['colher de sopa', 15]],
  ['Granola', 420, 10.0, 66.0, 13.0, 7.0, ['colher de sopa', 15]],
  ['Macarrão cozido', 102, 3.4, 19.9, 1.2, 1.3, ['prato raso', 150]],
  ['Batata inglesa cozida', 52, 1.2, 11.9, 0, 1.3, ['unidade média', 140]],
  ['Batata-doce cozida', 77, 0.6, 18.4, 0.1, 2.2, ['unidade média', 150]],
  ['Mandioca cozida', 125, 0.6, 30.1, 0.3, 1.6, ['pedaço', 100]],
  ['Banana prata', 98, 1.3, 26.0, 0.1, 2.0, ['unidade', 70]],
  ['Maçã', 56, 0.3, 15.2, 0, 1.3, ['unidade', 130]],
  ['Mamão papaia', 40, 0.5, 10.4, 0.1, 1.0, ['fatia', 170]],
  ['Laranja pera', 37, 1.0, 8.9, 0.1, 0.8, ['unidade', 140]],
  ['Morango', 30, 0.9, 6.8, 0.3, 1.7, ['xícara', 150]],
  ['Abacate', 96, 1.2, 6.0, 8.4, 6.3, ['colher de sopa', 45]],
  ['Uva', 53, 0.7, 13.6, 0.2, 0.9, ['cacho pequeno', 100]],
  ['Brócolis cozido', 25, 2.1, 4.4, 0.5, 3.4, ['xícara', 90]],
  ['Alface', 11, 1.3, 1.7, 0.2, 1.8, ['prato', 50]],
  ['Tomate', 15, 1.1, 3.1, 0.2, 1.2, ['unidade', 100]],
  ['Cenoura crua', 34, 1.3, 7.7, 0.2, 3.2, ['unidade', 70]],
  ['Azeite de oliva', 884, 0, 0, 100, 0, ['colher de sopa', 13]],
  ['Manteiga', 726, 0.4, 0.1, 82.4, 0, ['colher de chá', 5]],
  ['Pasta de amendoim', 589, 25.0, 20.0, 50.0, 6.0, ['colher de sopa', 15]],
  ['Castanha-do-pará', 643, 14.5, 15.1, 63.5, 7.9, ['unidade', 4]],
  ['Amendoim torrado', 606, 22.5, 18.7, 54.0, 8.0, ['punhado', 30]],
  ['Mel', 309, 0.4, 84.0, 0, 0, ['colher de sopa', 20]],
  ['Chocolate ao leite', 540, 7.2, 59.6, 30.3, 2.2, ['quadrado', 10]],
  ['Açaí (polpa com xarope)', 110, 0.7, 21.5, 3.7, 1.7, ['tigela 300 g', 300]],
  ['Café sem açúcar', 2, 0.1, 0.3, 0, 0, ['xícara', 50]],
  ['Suco de laranja natural', 45, 0.7, 10.4, 0.1, 0, ['copo 200 ml', 200]],
].map(([name, kcal, p, c, f, fiber, serving], i) => ({
  id: `taco-${i}`, name, kcal, p, c, f, fiber, serving: serving ? { label: serving[0], g: serving[1] } : null, source: 'TACO (aprox.)',
}));

/** Pesquisa online no Open Food Facts (produtos industrializados). */
export async function searchOpenFoodFacts(q) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&json=1&page_size=20&fields=code,product_name,brands,nutriments,serving_size,serving_quantity`;
  const r = await fetch(url);
  const data = await r.json();
  return (data.products || [])
    .filter((p) => p.product_name && p.nutriments?.['energy-kcal_100g'] != null)
    .map((p) => ({
      id: `off-${p.code}`,
      name: `${p.product_name}${p.brands ? ` (${p.brands.split(',')[0]})` : ''}`,
      kcal: Number(p.nutriments['energy-kcal_100g']) || 0,
      p: Number(p.nutriments.proteins_100g) || 0,
      c: Number(p.nutriments.carbohydrates_100g) || 0,
      f: Number(p.nutriments.fat_100g) || 0,
      fiber: Number(p.nutriments.fiber_100g) || 0,
      serving: p.serving_quantity ? { label: p.serving_size || 'porção', g: Number(p.serving_quantity) } : null,
      source: 'Open Food Facts',
    }));
}
