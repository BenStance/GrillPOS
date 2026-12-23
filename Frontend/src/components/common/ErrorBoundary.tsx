import React from 'react';
type Props={children:React.ReactNode;fallback:React.ComponentType<{error:Error;resetErrorBoundary:()=>void}>;onError?:(error:Error)=>void};
type State={error:Error|null};
export class ErrorBoundary extends React.Component<Props,State>{state:State={error:null};static getDerivedStateFromError(error:Error){return {error}}componentDidCatch(error:Error){this.props.onError?.(error)}render(){return this.state.error?<this.props.fallback error={this.state.error} resetErrorBoundary={()=>this.setState({error:null})}/>:this.props.children}}
