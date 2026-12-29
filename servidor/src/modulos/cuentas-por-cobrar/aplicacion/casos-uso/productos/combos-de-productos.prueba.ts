import { beforeEach, describe, expect, it } from 'vitest';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  ProductosEnMemoria,
  ReferenciasDeProductoEnMemoria,
  ModulosDeProductosFijos,
  RecetasAlMomentoFijas,
} from '../../../pruebas/dobles-de-productos.js';
import { PermisosEnMemoria } from '../../../pruebas/dobles-de-autorizaciones.js';
import type { SolicitudDeProducto } from '../../dto/producto.dto.js';
import { ActualizarProducto } from './actualizar-producto.js';
import { CrearProducto } from './crear-producto.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();

const servicio = (cambios: Partial<SolicitudDeProducto> = {}): SolicitudDeProducto => ({
  nombre: 'Corte de cabello',
  codigo: null,
  tipo: 'servicio',
  articuloId: null,
  descarga: null,
  precio: '50.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  ...cambios,
});

let crear: CrearProducto;
let actualizar: ActualizarProducto;

beforeEach(() => {
  const registros = new ProductosEnMemoria();
  const modulos = new ModulosDeProductosFijos();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: registros,
    consultas: registros,
    referencias: new ReferenciasDeProductoEnMemoria(registros),
    auditoria: new AuditoriaEnMemoria(),
    modulos,
    permisosDeUsuario: new PermisosEnMemoria(),
    recetasAlMomento: new RecetasAlMomentoFijas(),
  };
  crear = new CrearProducto(dependencias);
  actualizar = new ActualizarProducto(dependencias);
});

describe('un componente de combo', () => {
  it('no puede volverse combo mientras sea componente de otro', async () => {
    const taza = await crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    await crear.ejecutar(
      operador,
      servicio({ nombre: 'Desayuno', tipo: 'combo', componentes: [{ productoId: taza.id, cantidad: '1' }] }),
    );
    const pan = await crear.ejecutar(operador, servicio({ nombre: 'Pan' }));

    const comoCombo = actualizar.ejecutar(operador, {
      productoId: taza.id,
      solicitud: servicio({
        nombre: 'Nuevo',
        tipo: 'combo',
        componentes: [{ productoId: pan.id, cantidad: '1' }],
      }),
    });

    await expect(comoCombo).rejects.toThrow('ya es componente');
  });
});
