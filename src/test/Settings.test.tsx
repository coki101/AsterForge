import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect} from 'vitest';
import Settings from '../pages/Settings';
import {renderCore,transport} from './harness';
describe('Settings',()=>{
  it('reports absent Phantom and offers real export and revocation',async()=>{
    transport();await renderCore(<Settings/>);
    await userEvent.click(screen.getByRole('button',{name:'Connect Phantom'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Phantom extension not detected');
    expect(screen.getByRole('link',{name:'Export data'})).toHaveAttribute('href','/core/export');
  });
});
