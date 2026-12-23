/**
 * PL-8g (§37.27, 4): la entrega a la otra persona no puede ser posterior al día en que se registró la entrega original;
 * en uno que quedó por pagar cuenta el día en que se pagó, y en una cadena, el primer registro.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  anularPorError,
  entregarAnticipo,
  ok,
  otraPersona,
  prepararEmpresa,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'topedeentrega', '2026-01-01');
});

const elDia = (dia: number) => vi.setSystemTime(new Date(`2026-07-${dia}T18:00:00Z`));

const corregir = (descuentoId: string, trabajadorId: string, fecha: string) =>
  anularPorError(empresa.cuenta.propietario, { descuentoId, a: { trabajadorId, fecha } });

const fichaDe = async (descuentoId: string) =>
  (await empresa.cuenta.propietario.get(`/api/planilla/descuentos/${descuentoId}`)).cuerpo;

describe('la fecha tope de la entrega a la otra persona', () => {
  it('el mismo día del registro se acepta; un día después se rechaza y A sigue igual', async () => {
    elDia(15);
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-10' });
    expect(await fichaDe(deA)).toMatchObject({ diaDeRegistroDeLaEntrega: '2026-07-15' });
    elDia(17);

    const despues = await corregir(deA, b, '2026-07-16');

    expect(despues.cuerpo.error.mensaje).toBe(
      'La entrega no puede ser posterior al 15/07/2026, el día en que se registró este anticipo. ' +
        'Si el dinero se entregó después, regístrelo como un anticipo nuevo.',
    );
    expect(await fichaDe(deA)).toMatchObject({ estado: 'vigente', anuladoPorError: false });
    ok(await corregir(deA, b, '2026-07-15'));
  });

  it('creado un día y pagado otro, cuenta el del pago', async () => {
    elDia(13);
    const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
    const pendiente = await empresa.cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: a,
      monto: '500.00',
    });
    ok(pendiente);
    const id = pendiente.cuerpo.descuento.id as string;
    const pagador = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Quien',
      apellidos: 'Entrega',
      permisos: [
        'planilla.montos.ver',
        'planilla.descuentos.ver',
        'planilla.anticipos.pagar',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });
    elDia(15);
    const efectivo = { forma: 'efectivo_sin_banco', pagador: 'Caja', constancia: 'firma' };
    ok(await pagador.post(`/api/planilla/anticipos/${id}/pagar`, efectivo));
    elDia(17);

    const despues = await corregir(id, b, '2026-07-16');

    expect(despues.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
    ok(await corregir(id, b, '2026-07-15'));
  });

  it('en cadena de A a B y a C cuenta el registro de la primera entrega', async () => {
    elDia(14);
    const [a, b, c] = [await otraPersona(empresa), await otraPersona(empresa), await otraPersona(empresa)];
    const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-14' });
    elDia(17);
    const primera = await corregir(deA, b, '2026-07-10');
    ok(primera);
    const deB = primera.cuerpo.corregidoEnDescuentoId as string;

    const despues = await corregir(deB, c, '2026-07-15');

    expect(despues.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
    ok(await corregir(deB, c, '2026-07-14'));
  });
});
