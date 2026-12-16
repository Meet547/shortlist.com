import React from 'react';

export class ErrorBoundary extends React.Component{
  constructor(props){super(props);this.state={failed:false};}
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    if(!this.state.failed)return this.props.children;
    return <main className="app-error" role="alert">
      <h1>Something went wrong.</h1>
      <p>Reload this tab to try to recover your draft.</p>
      <button className="button primary" onClick={()=>window.location.reload()}>Reload Shortlist</button>
    </main>;
  }
}
