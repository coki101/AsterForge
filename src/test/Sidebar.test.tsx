import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect,vi} from 'vitest';
import Sidebar from '../components/Sidebar';
import {renderCore,transport} from './harness';
describe('Sidebar',()=>{
  it('navigates to private pages and reports the offline engine',async()=>{
    transport();const navigate=vi.fn();await renderCore(<Sidebar currentPage="dashboard" onNavigate={navigate}/>);
    await userEvent.click(screen.getByRole('button',{name:'Agent Builder'}));expect(navigate).toHaveBeenCalledWith('agents');
    expect(screen.getByText('Engine offline')).toBeVisible();expect(screen.getByText('0 agents in queue')).toBeVisible();
  });
});
