// @vitest-environment jsdom
import {afterEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {Link, MemoryRouter, Route, Routes} from 'react-router-dom';
import {PrototiposSigepRegimeJuridicoNovoPage} from './PrototiposPage';
afterEach(cleanup);
vi.stubGlobal('matchMedia', vi.fn(() => ({matches:false,addListener:vi.fn(),removeListener:vi.fn(),addEventListener:vi.fn(),removeEventListener:vi.fn()})));
it('edita e salva apenas documentos legais e mantém os dados do regime bloqueados', async () => {
  render(<MemoryRouter initialEntries={['/prototipos/sigep/regime-juridico/1/editar']}><Routes>
    <Route path='/prototipos/sigep/regime-juridico/:id/editar' element={<PrototiposSigepRegimeJuridicoNovoPage/>}/>
    <Route path='/prototipos/sigep/regime-juridico/:id/visualizar' element={<PrototiposSigepRegimeJuridicoNovoPage/>}/>
    <Route path='/prototipos/sigep/regime-juridico' element={<Link to='/prototipos/sigep/regime-juridico/1/visualizar'>Consultar registro salvo</Link>}/>
  </Routes></MemoryRouter>);
  expect(screen.getByDisplayValue('ESTATUTÁRIO CIVIL').matches(':disabled')).toBe(true);
  expect(screen.queryByDisplayValue('EC')).toBeNull();
  expect(screen.getByDisplayValue('01/01/2026').matches(':disabled')).toBe(true);
  const buscar = screen.getByLabelText('Buscar documentos legais associados');
  expect(buscar.matches(':disabled')).toBe(false);
  fireEvent.focus(buscar);
  fireEvent.click(screen.getByRole('checkbox', {name:/Lei 12.345/}));
  fireEvent.click(screen.getByRole('button', {name:'Concluir'}));
  fireEvent.click(screen.getByRole('button', {name:'Salvar alterações'}));
  await waitFor(() => expect(screen.getByText('Consultar registro salvo')).toBeTruthy());
  fireEvent.click(screen.getByText('Consultar registro salvo'));
  expect(screen.getByDisplayValue('ESTATUTÁRIO CIVIL').matches(':disabled')).toBe(true);
  expect(screen.getAllByText('Lei 12.345/2023').length).toBeGreaterThan(0);
  expect(screen.getByLabelText('Buscar documentos legais associados').matches(':disabled')).toBe(true);
  expect(screen.queryByRole('button', {name:'Salvar alterações'})).toBeNull();
});
