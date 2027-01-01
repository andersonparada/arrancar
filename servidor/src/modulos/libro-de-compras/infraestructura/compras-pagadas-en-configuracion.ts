import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ComprasPagadas } from '../aplicacion/puertos/puertos-de-pagos.js';

export const CLAVE_DE_COMPRAS_PAGADAS = 'libro-de-compras.compras_pagadas.activas';

export class ComprasPagadasEnConfiguracion implements ComprasPagadas {
  activas({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>(CLAVE_DE_COMPRAS_PAGADAS, { cuentaId, empresaId });
  }
}
