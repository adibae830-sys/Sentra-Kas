import { executePortalNonAnggotaApply, executePortalRegister } from '../_sheets.js';
import { sendNonAnggotaPembiayaanEmailNotification } from '../_email.js';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      type?: 'memberRegister' | 'nonAnggotaApply';
      spreadsheetId?: string;
      nama?: string;
      alamat?: string;
      nohp?: string;
      username?: string;
      password?: string;
      namaPemohon?: string;
      namaBarang?: string;
      hargaBarang?: number | string;
      tenor?: number | string;
      appUrl?: string;
    };

    if (body?.type === 'nonAnggotaApply') {
      const result = await executePortalNonAnggotaApply(body);
      if (result.status === 200 && result.body && 'idPembiayaan' in result.body) {
        const b = result.body as {
          idPembiayaan: string;
          namaPemohon: string;
          nohp: string;
          namaBarang: string;
          hargaBarang: number;
          marginPersen: number;
          totalPembiayaan: number;
          tenor: number;
          estimasiCicilan: number;
          tanggal: string;
        };
        await sendNonAnggotaPembiayaanEmailNotification({
          ...b,
          appUrl: body.appUrl,
        }).catch(() => {});
      }
      return Response.json(result.body, { status: result.status });
    }

    const result = await executePortalRegister(body);
    return Response.json(result.body, { status: result.status });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses pendaftaran.' },
      { status: 500 }
    );
  }
}

