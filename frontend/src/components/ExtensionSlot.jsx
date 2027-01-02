import { Component, Fragment, useEffect, useState } from 'react'
import { getExtensionPoints, subscribeExtensionPoints } from '../plugin/ExtensionPointRegistry'

function SlotItem({ item, slotProps }) {
    return item.fn(slotProps)
}

class ExtensionSlotErrorBoundary extends Component {
    constructor(props) {
        super(props)
        this.state = { hasError: false }
    }

    static getDerivedStateFromError() {
        return { hasError: true }
    }

    componentDidCatch(error, info) {
        console.error(`[plugin] 扩展点 ${this.props.name} 渲染失败:`, this.props.pluginId, error, info)
    }

    render() {
        return this.state.hasError ? null : this.props.children
    }
}

export function ExtensionSlot({ name, pluginName, ...props }) {
    const [items, setItems] = useState(() => getExtensionPoints(name))

    useEffect(() => {
        const read = () => setItems([...getExtensionPoints(name)])
        read()
        return subscribeExtensionPoints(read)
    }, [name])

    const visible = pluginName
        ? items.filter((item) => item.id.startsWith(`${pluginName}:`))
        : items
    if (visible.length === 0) {
        return null
    }
    return (
        <Fragment>
            {visible.map((item, index) => (
                <ExtensionSlotErrorBoundary key={item.id || index} name={name} pluginId={item.id}>
                    <SlotItem item={item} slotProps={props} />
                </ExtensionSlotErrorBoundary>
            ))}
        </Fragment>
    )
}
