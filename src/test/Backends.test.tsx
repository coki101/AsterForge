import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect} from 'vitest';
import Backends from '../pages/Backends';
import {renderCore,transport} from './harness';
describe('Infrastructure',()=>{
  it('refreshes real engine status and reports no installed model',async()=>{
    const fetcher=transport();await renderCore(<Backends/>);
    await userEvent.click(screen.getByRole('button',{name:'Refresh'}));
    expect(await screen.findByText('No installed model reported.')).toBeVisible();expect(fetcher).toHaveBeenCalledWith('/core/status',expect.anything());
  });
});
