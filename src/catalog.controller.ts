import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { categorias, productos } from './catalog.data';

function normalizar(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

@ApiTags('Catálogo')
@Controller()
export class CatalogController {
  @Get('categorias')
  categorias() { return categorias; }

  @Get('productos')
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'categoria', required: false })
  @ApiQuery({ name: 'pagina', required: false })
  @ApiQuery({ name: 'limite', required: false })
  productos(@Query('q') q?: string, @Query('categoria') categoria?: string,
    @Query('pagina') pagina?: string, @Query('limite') limite?: string) {
    const buscado = normalizar(typeof q === 'string' ? q.trim().slice(0, 100) : '');
    const palabras = buscado.match(/[a-z0-9]+/g) ?? [];
    const codigo = palabras.join('');
    const paginaSolicitada = Math.max(1, Math.floor(Number(pagina)) || 1);
    const porPagina = Math.min(50, Math.max(1, Math.floor(Number(limite)) || 12));
    const exactas = [];
    const parciales = [];
    for (const producto of productos) {
      if (categoria && producto.categoria !== categoria) continue;
      const referencia = normalizar(producto.referencia ?? '').replace(/[^a-z0-9]/g, '');
      const texto = normalizar([producto.nombre, producto.referencia].join(' '))
        .replace(/oxido de etileno/g, 'oxido de etileno eto');
      if (codigo && referencia === codigo) exactas.push(producto);
      else if (!buscado || (palabras.length && palabras.every(palabra => texto.includes(palabra)))) parciales.push(producto);
    }
    const coincidencias = [...exactas, ...parciales];
    const paginaActual = Math.min(paginaSolicitada, Math.max(1, Math.ceil(coincidencias.length / porPagina)));
    const offset = (paginaActual - 1) * porPagina;
    return { items: coincidencias.slice(offset, offset + porPagina), total: coincidencias.length,
      pagina: paginaActual, limite: porPagina };
  }

  @Get('productos/:slug')
  producto(@Param('slug') slug: string) {
    const slugActual = slug === 'control-biologico-peroxido-de-hidrogeno-lectura-ultra-rapida-20-minutos-bt96'
      ? 'indicador-biologico-peroxido-de-hidrogeno-bt96' : slug;
    const producto = productos.find(p => p.slug === slugActual);
    if (!producto) throw new NotFoundException('Producto no encontrado');
    return producto;
  }
}
