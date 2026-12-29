import { and, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { departamentos, municipios } from '../../../core/geografia/infraestructura/persistencia/geografia.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ClientesDeFacturas,
  EmisoresDeFacturas,
} from '../../aplicacion/puertos/puertos-de-certificacion-de-venta.js';

const COLUMNAS = {
  nombreComercialSat: localidades.nombreComercialSat,
  codigo: localidades.codigoEstablecimientoSat,
  direccion: localidades.direccion,
  codigoPostal: localidades.codigoPostal,
  municipio: municipios.nombre,
  departamento: departamentos.nombre,
};

interface Empresa {
  nit: string | null;
  nombre: string;
}

async function leerEmpresa(empresaId: string): Promise<Empresa> {
  const [empresa] = await transaccionEnCurso()
    .select({ nit: empresas.nit, nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, empresaId));
  return empresa!;
}

/** @throws RecursoNoEncontrado. */
async function leerEstablecimiento(localidadId: string) {
  const [lugar] = await transaccionEnCurso()
    .select(COLUMNAS)
    .from(localidades)
    .leftJoin(departamentos, eq(departamentos.codigo, localidades.departamentoCodigo))
    .leftJoin(
      municipios,
      and(
        eq(municipios.departamentoCodigo, localidades.departamentoCodigo),
        eq(municipios.codigo, localidades.municipioCodigo),
      ),
    )
    .where(eq(localidades.id, localidadId));
  if (!lugar) throw new RecursoNoEncontrado('El establecimiento de la forma de venta');
  return lugar;
}

type Establecimiento = Awaited<ReturnType<typeof leerEstablecimiento>>;

const direccionDe = (lugar: Establecimiento) => ({
  direccion: lugar.direccion ?? '',
  codigoPostal: lugar.codigoPostal ?? '',
  municipio: lugar.municipio ?? '',
  departamento: lugar.departamento ?? '',
  pais: 'GT',
});

/** La foto del emisor: la empresa y el establecimiento de la forma. Lo que falte lo señala la validación. */
export class EmisoresDeFacturasDrizzle implements EmisoresDeFacturas {
  async de(empresaId: string, localidadId: string) {
    const empresa = await leerEmpresa(empresaId);
    const lugar = await leerEstablecimiento(localidadId);
    return {
      nit: empresa.nit ?? '',
      razonSocial: empresa.nombre,
      nombreComercial: lugar.nombreComercialSat ?? empresa.nombre,
      codigoDeEstablecimiento: lugar.codigo ?? 0,
      direccion: direccionDe(lugar),
    };
  }
}

export class ClientesDeFacturasDrizzle implements ClientesDeFacturas {
  async ficha(clienteId: string) {
    const [fila] = await transaccionEnCurso()
      .select({
        nombre: terceros.nombreMostrar,
        razonSocial: terceros.razonSocial,
        nit: terceros.nit,
        dpi: terceros.dpi,
        correo: terceros.correo,
        activo: clientes.activo,
      })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(clientes.id, clienteId));
    return fila ?? null;
  }
}
